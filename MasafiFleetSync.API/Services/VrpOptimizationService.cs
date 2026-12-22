using MasafiFleetSync.API.Data;
using MasafiFleetSync.API.Models;
using Microsoft.EntityFrameworkCore;
using System.Globalization;
using System.Text.Json;

namespace MasafiFleetSync.API.Services
{
    public class OptimizeRequest
    {
        // Optional: restrict to these orders. Empty/null = all pending, unassigned orders.
        public List<int>? OrderIds { get; set; }
    }

    // Read-only: never mutates orders, vehicles or notifications.
    // Capacity-aware Clarke-Wright savings + 2-opt over an OSRM /table matrix (Haversine fallback).
    // (Google.OrTools could not be restored offline; this deterministic solver is the fallback.)
    public class VrpOptimizationService
    {
        public const double DepotLat = 25.2861;   // Central Depot Masafi (matches YARD_LOCATION in the dispatch screen)
        public const double DepotLng = 56.3314;
        private const double RoadFactor = 1.3;     // Haversine -> approximate road distance
        private const double FallbackSpeedKmh = 45;
        private const double ServiceMinutesPerStop = 20;

        private readonly AppDbContext _context;
        private readonly IHttpClientFactory _http;
        private readonly ILogger<VrpOptimizationService> _logger;

        public VrpOptimizationService(AppDbContext context, IHttpClientFactory http, ILogger<VrpOptimizationService> logger)
        {
            _context = context;
            _http = http;
            _logger = logger;
        }

        private sealed record Stop(int OrderId, double Lat, double Lng, int Volume, string Address);
        private sealed record Truck(int VehicleId, string Plate, int Capacity, int? DriverId, string? DriverName);

        public async Task<object> OptimizeAsync(List<int>? orderIds, CancellationToken ct)
        {
            var unassigned = new List<object>();
            var skippedVehicles = new List<object>();

            // ---- Orders ----
            var q = _context.WaterOrders.AsNoTracking().Where(o => o.OrderStatus == "Pending" && o.AssignedVehicleId == null);
            bool selected = orderIds != null && orderIds.Count > 0;
            if (selected) q = q.Where(o => orderIds!.Contains(o.Id));
            var orders = await q.OrderBy(o => o.Id).ToListAsync(ct);

            if (selected)
            {
                foreach (var missing in orderIds!.Except(orders.Select(o => o.Id)))
                    unassigned.Add(new { orderId = missing, reason = "Order not found, not pending, or already assigned." });
            }

            var stops = new List<Stop>();
            foreach (var o in orders)
            {
                double lat = (double)o.TargetLatitude, lng = (double)o.TargetLongitude;
                if (!ValidCoord(lat, lng))
                {
                    unassigned.Add(new { orderId = o.Id, reason = "Missing or invalid delivery coordinates." });
                    continue;
                }
                if (o.VolumeGallons <= 0)
                {
                    unassigned.Add(new { orderId = o.Id, reason = "Order volume is zero or missing." });
                    continue;
                }
                stops.Add(new Stop(o.Id, lat, lng, o.VolumeGallons, o.DeliveryAddress ?? ""));
            }

            // ---- Vehicles (available, compliant tankers with an active driver, same pool as manual dispatch) ----
            var vehicles = await _context.Vehicles.AsNoTracking().ToListAsync(ct);
            var drivers = await _context.Drivers.AsNoTracking().ToListAsync(ct);
            var trucks = new List<Truck>();
            foreach (var v in vehicles)
            {
                string? why = null;
                if (!v.IsCompliant) why = "Vehicle is not compliant.";
                else if (!(string.Equals(v.Status, "Available", StringComparison.OrdinalIgnoreCase) || string.Equals(v.Status, "Active", StringComparison.OrdinalIgnoreCase)))
                    why = $"Vehicle status is '{v.Status}' (must be Available/Active).";
                else if ((v.Type ?? "").IndexOf("tanker", StringComparison.OrdinalIgnoreCase) < 0) why = $"Vehicle type '{v.Type}' is not a tanker.";
                else if (v.Capacity <= 0) why = "Vehicle capacity is not set.";

                Driver? drv = null;
                if (why == null)
                {
                    string plate = (v.VehicleNumber ?? "").Trim().ToLower();
                    drv = drivers.FirstOrDefault(d =>
                        !string.IsNullOrEmpty(plate) &&
                        ((d.PlateNumber ?? "").Trim().ToLower() == plate ||
                         (d.VehicleAssignment ?? "").Trim().ToLower().Contains(plate)) &&
                        !(d.Status ?? "").Contains("Pending", StringComparison.OrdinalIgnoreCase) &&
                        !(d.Status ?? "").Contains("Suspend", StringComparison.OrdinalIgnoreCase) &&
                        !(d.Status ?? "").Contains("Block", StringComparison.OrdinalIgnoreCase));
                }

                if (why != null) skippedVehicles.Add(new { vehicleId = v.Id, plateNumber = v.VehicleNumber, reason = why });
                else trucks.Add(new Truck(v.Id, v.VehicleNumber ?? "", v.Capacity, drv?.Id, drv?.Name));   // no driver on the plate: admin picks one before applying
            }

            // Approved, compliant drivers the admin can pick from for a tanker that has no driver of its own.
            var availableDrivers = drivers
                .Where(d => !(d.Status ?? "").Contains("Pending", StringComparison.OrdinalIgnoreCase)
                         && !(d.Status ?? "").Contains("Suspend", StringComparison.OrdinalIgnoreCase)
                         && !(d.Status ?? "").Contains("Block", StringComparison.OrdinalIgnoreCase)
                         && !(d.ComplianceStatus ?? "").Contains("Non", StringComparison.OrdinalIgnoreCase))
                .Select(d => new { id = d.Id, name = d.Name, plateNumber = d.PlateNumber })
                .ToList();

            var empty = new { depot = new { lat = DepotLat, lng = DepotLng }, routes = new List<object>(), unassignedOrders = unassigned, skippedVehicles, availableDrivers, matrixSource = "none", solver = "savings+2opt", totalDistanceKm = 0.0, totalDurationMinutes = 0.0, orderCount = orders.Count };

            if (stops.Count == 0) return empty;
            if (trucks.Count == 0)
            {
                foreach (var s in stops) unassigned.Add(new { orderId = s.OrderId, reason = "No available, compliant tanker." });
                return empty;
            }

            int maxCap = trucks.Max(t => t.Capacity);
            var feasible = new List<Stop>();
            foreach (var s in stops)
            {
                if (s.Volume > maxCap) unassigned.Add(new { orderId = s.OrderId, reason = $"Order volume {s.Volume} gal exceeds the largest available tanker ({maxCap} gal)." });
                else feasible.Add(s);
            }
            if (feasible.Count == 0) return empty with { unassignedOrders = unassigned, skippedVehicles = skippedVehicles };

            // ---- Matrix (node 0 = depot, 1..n = stops) ----
            var (dist, dur, source) = await BuildMatrixAsync(feasible, ct);
            int n = feasible.Count;

            // ---- Clarke-Wright savings, capacity-bounded by the largest tanker ----
            var routes = Savings(n, dist, feasible.Select(s => s.Volume).ToArray(), maxCap);
            // Savings can leave more routes than tankers (zero/negative savings are never merged); fold the cheapest fits together.
            routes = Consolidate(routes, feasible.Select(s => s.Volume).ToArray(), dist, trucks.Count, maxCap);
            foreach (var r in routes) TwoOpt(r, dist);

            // ---- Assign routes to tankers (best fit by capacity) ----
            var ordered = routes.OrderByDescending(r => r.Sum(i => feasible[i - 1].Volume)).ToList();
            var free = trucks.OrderBy(t => t.Capacity).ThenBy(t => t.DriverId == null).ToList();
            var result = new List<object>();
            double grandKm = 0, grandMin = 0;

            foreach (var r in ordered)
            {
                int load = r.Sum(i => feasible[i - 1].Volume);
                var truck = free.FirstOrDefault(t => t.Capacity >= load);
                if (truck == null)
                {
                    foreach (var i in r) unassigned.Add(new { orderId = feasible[i - 1].OrderId, reason = "No remaining tanker with enough capacity (all suitable tankers already have a route)." });
                    continue;
                }
                free.Remove(truck);

                var stopsOut = new List<object>();
                double km = 0, min = 0; int prev = 0; int seq = 1;
                foreach (var i in r)
                {
                    double legKm = dist[prev, i], legMin = dur[prev, i] / 60.0;
                    km += legKm; min += legMin;
                    stopsOut.Add(new
                    {
                        orderId = feasible[i - 1].OrderId,
                        stopSequence = seq++,
                        etaMinutes = Math.Round(min, 1),
                        distanceFromPrevKm = Math.Round(legKm, 2),
                        volumeGallons = feasible[i - 1].Volume,
                        address = feasible[i - 1].Address,
                        coordinates = new[] { feasible[i - 1].Lat, feasible[i - 1].Lng }
                    });
                    min += ServiceMinutesPerStop; prev = i;
                }
                km += dist[prev, 0]; min += dur[prev, 0] / 60.0;
                grandKm += km; grandMin += min;

                result.Add(new
                {
                    vehicleId = truck.VehicleId,
                    plateNumber = truck.Plate,
                    driverId = truck.DriverId,
                    driverName = truck.DriverName,
                    needsDriver = truck.DriverId == null,
                    totalDistanceKm = Math.Round(km, 2),
                    totalDurationMinutes = Math.Round(min, 1),
                    usedCapacity = load,
                    capacity = truck.Capacity,
                    stops = stopsOut
                });
            }

            return new
            {
                depot = new { lat = DepotLat, lng = DepotLng },
                routes = result,
                unassignedOrders = unassigned,
                skippedVehicles,
                availableDrivers,
                matrixSource = source,
                solver = "savings+2opt",
                totalDistanceKm = Math.Round(grandKm, 2),
                totalDurationMinutes = Math.Round(grandMin, 1),
                orderCount = orders.Count
            };
        }

        private static bool ValidCoord(double lat, double lng) =>
            !(lat == 0 && lng == 0) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180 && !double.IsNaN(lat) && !double.IsNaN(lng);

        // ---------- matrix ----------
        private async Task<(double[,] dist, double[,] dur, string source)> BuildMatrixAsync(List<Stop> stops, CancellationToken ct)
        {
            int n = stops.Count + 1;
            var pts = new List<(double lat, double lng)> { (DepotLat, DepotLng) };
            pts.AddRange(stops.Select(s => (s.Lat, s.Lng)));

            var dist = new double[n, n];
            var dur = new double[n, n];
            for (int i = 0; i < n; i++)
                for (int j = 0; j < n; j++)
                {
                    if (i == j) continue;
                    double km = Haversine(pts[i], pts[j]) * RoadFactor;
                    dist[i, j] = km;
                    dur[i, j] = km / FallbackSpeedKmh * 3600.0;
                }

            if (n > 100) return (dist, dur, "haversine"); // public OSRM table limit

            // Hard 9s ceiling: DNS/connect stalls (e.g. no internet) can ignore cancellation tokens,
            // so never await the network call unconditionally.
            var fetch = FetchOsrmAsync(pts, n, ct);
            var winner = await Task.WhenAny(fetch, Task.Delay(TimeSpan.FromSeconds(4), ct));
            if (winner == fetch)
            {
                try
                {
                    var osrm = await fetch;
                    if (osrm.HasValue)
                    {
                        var (od, om, filled, total) = osrm.Value;
                        for (int i = 0; i < n; i++)
                            for (int j = 0; j < n; j++)
                                if (i != j && !double.IsNaN(od[i, j]) && !double.IsNaN(om[i, j])) { dur[i, j] = od[i, j]; dist[i, j] = om[i, j]; }
                        return (dist, dur, filled == total ? "osrm" : "osrm+haversine");
                    }
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(ex, "OSRM table request failed; using Haversine matrix.");
                }
            }
            else
            {
                _ = fetch.ContinueWith(t => { var _e = t.Exception; }, TaskScheduler.Default); // observe late failures
                _logger.LogWarning("OSRM table request timed out; using Haversine matrix.");
            }
            return (dist, dur, "haversine");
        }

        // Returns duration (s) and distance (km) matrices; NaN where OSRM had no value. Null on HTTP failure.
        private async Task<(double[,] dur, double[,] km, int filled, int total)?> FetchOsrmAsync(List<(double lat, double lng)> pts, int n, CancellationToken ct)
        {
            var coords = string.Join(";", pts.Select(p => $"{p.lng.ToString(CultureInfo.InvariantCulture)},{p.lat.ToString(CultureInfo.InvariantCulture)}"));
            var url = $"https://router.project-osrm.org/table/v1/driving/{coords}?annotations=duration,distance";
            using var cts = CancellationTokenSource.CreateLinkedTokenSource(ct);
            cts.CancelAfter(TimeSpan.FromSeconds(3));
            var client = _http.CreateClient();
            client.Timeout = TimeSpan.FromSeconds(3);
            HttpResponseMessage resp;
            string body;
            try
            {
                // Network/TLS/timeout failures are expected when OSRM is unreachable: handle them here so the caller just falls back to Haversine.
                resp = await client.GetAsync(url, cts.Token);
                using (resp)
                {
                    if (!resp.IsSuccessStatusCode) return null;
                    body = await resp.Content.ReadAsStringAsync(cts.Token);
                }
            }
            catch (Exception ex) when (ex is HttpRequestException || ex is OperationCanceledException || ex is IOException)
            {
                _logger.LogWarning("OSRM unreachable ({Reason}); using Haversine matrix.", ex.GetBaseException().Message);
                return null;
            }
            using var doc = JsonDocument.Parse(body);
            var root = doc.RootElement;
            if (!root.TryGetProperty("durations", out var dArr) || !root.TryGetProperty("distances", out var mArr)) return null;

            var dur = new double[n, n]; var km = new double[n, n];
            int filled = 0, total = 0;
            for (int i = 0; i < n; i++)
                for (int j = 0; j < n; j++)
                {
                    dur[i, j] = double.NaN; km[i, j] = double.NaN;
                    if (i == j) continue;
                    total++;
                    var dv = dArr[i][j]; var mv = mArr[i][j];
                    if (dv.ValueKind == JsonValueKind.Number && mv.ValueKind == JsonValueKind.Number)
                    {
                        dur[i, j] = dv.GetDouble(); km[i, j] = mv.GetDouble() / 1000.0; filled++;
                    }
                }
            return (dur, km, filled, total);
        }

        private static double Haversine((double lat, double lng) a, (double lat, double lng) b)
        {
            const double R = 6371.0;
            double dLat = (b.lat - a.lat) * Math.PI / 180, dLng = (b.lng - a.lng) * Math.PI / 180;
            double h = Math.Sin(dLat / 2) * Math.Sin(dLat / 2) +
                       Math.Cos(a.lat * Math.PI / 180) * Math.Cos(b.lat * Math.PI / 180) * Math.Sin(dLng / 2) * Math.Sin(dLng / 2);
            return 2 * R * Math.Asin(Math.Min(1, Math.Sqrt(h)));
        }

        // ---------- solver ----------
        // Returns routes as lists of node indexes (1..n), depot implicit at both ends.
        private static List<List<int>> Savings(int n, double[,] d, int[] vol, int cap)
        {
            var routeOf = new int[n + 1];
            var routes = new Dictionary<int, List<int>>();
            var load = new Dictionary<int, int>();
            for (int i = 1; i <= n; i++) { routeOf[i] = i; routes[i] = new List<int> { i }; load[i] = vol[i - 1]; }

            var savings = new List<(double s, int i, int j)>();
            for (int i = 1; i <= n; i++)
                for (int j = i + 1; j <= n; j++)
                    savings.Add((d[0, i] + d[j, 0] - d[i, j], i, j));
            savings.Sort((a, b) => { int c = b.s.CompareTo(a.s); return c != 0 ? c : (a.i != b.i ? a.i.CompareTo(b.i) : a.j.CompareTo(b.j)); });

            foreach (var (s, i, j) in savings)
            {
                if (s <= 0) break;
                int ri = routeOf[i], rj = routeOf[j];
                if (ri == rj) continue;
                var A = routes[ri]; var B = routes[rj];
                if (load[ri] + load[rj] > cap) continue;

                List<int>? merged = null;
                if (A[^1] == i && B[0] == j) { merged = A.Concat(B).ToList(); }
                else if (B[^1] == j && A[0] == i) { merged = B.Concat(A).ToList(); }
                else if (A[^1] == i && B[^1] == j) { merged = A.Concat(Enumerable.Reverse(B)).ToList(); }
                else if (A[0] == i && B[0] == j) { merged = Enumerable.Reverse(A).Concat(B).ToList(); }
                if (merged == null) continue;

                int newLoad = load[ri] + load[rj];
                routes.Remove(rj); routes[ri] = merged; load[ri] = newLoad; load.Remove(rj);
                foreach (var node in merged) routeOf[node] = ri;
            }
            return routes.Values.ToList();
        }

        // While there are more routes than tankers, merge the pair (capacity permitting) that adds the least distance.
        private static List<List<int>> Consolidate(List<List<int>> routes, int[] vol, double[,] d, int maxRoutes, int cap)
        {
            routes = routes.Select(r => r.ToList()).ToList();
            while (routes.Count > maxRoutes)
            {
                double bestInc = double.MaxValue; int bi = -1, bj = -1; List<int>? bestMerged = null;
                for (int a = 0; a < routes.Count; a++)
                    for (int b = a + 1; b < routes.Count; b++)
                    {
                        if (routes[a].Sum(i => vol[i - 1]) + routes[b].Sum(i => vol[i - 1]) > cap) continue;
                        var A = routes[a]; var B = routes[b];
                        var rA = Enumerable.Reverse(A).ToList(); var rB = Enumerable.Reverse(B).ToList();
                        var baseCost = RouteCost(A, d) + RouteCost(B, d);
                        foreach (var cand in new[] { A.Concat(B).ToList(), B.Concat(A).ToList(), A.Concat(rB).ToList(), rA.Concat(B).ToList() })
                        {
                            double inc = RouteCost(cand, d) - baseCost;
                            if (inc < bestInc) { bestInc = inc; bi = a; bj = b; bestMerged = cand; }
                        }
                    }
                if (bestMerged == null) break;
                routes[bi] = bestMerged; routes.RemoveAt(bj);
            }
            return routes;
        }

        private static double RouteCost(List<int> r, double[,] d)
        {
            double c = 0; int prev = 0;
            foreach (var i in r) { c += d[prev, i]; prev = i; }
            return c + d[prev, 0];
        }

        private static void TwoOpt(List<int> r, double[,] d)
        {
            if (r.Count < 3) { if (r.Count == 2 && RouteCost(new List<int> { r[1], r[0] }, d) + 1e-9 < RouteCost(r, d)) r.Reverse(); return; }
            bool improved = true; int guard = 0;
            while (improved && guard++ < 200)
            {
                improved = false;
                double best = RouteCost(r, d);
                for (int i = 0; i < r.Count - 1; i++)
                    for (int k = i + 1; k < r.Count; k++)
                    {
                        var cand = new List<int>(r);
                        cand.Reverse(i, k - i + 1);
                        double c = RouteCost(cand, d);
                        if (c + 1e-9 < best) { r.Clear(); r.AddRange(cand); best = c; improved = true; }
                    }
            }
        }
    }
}
