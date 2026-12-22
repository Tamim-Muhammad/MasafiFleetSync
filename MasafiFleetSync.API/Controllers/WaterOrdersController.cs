using MasafiFleetSync.API.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using MasafiFleetSync.API.Data;
using MasafiFleetSync.API.Models;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using System.Security.Claims;

namespace MasafiFleetSync.API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class WaterOrdersController : ControllerBase
    {
        private readonly AppDbContext _context;
        private readonly VrpOptimizationService _vrp;

        public WaterOrdersController(AppDbContext context, VrpOptimizationService vrp)
        {
            _context = context;
            _vrp = vrp;
        }

        // POST: api/WaterOrders/optimize  (suggest only: never mutates orders, vehicles or notifications)
        [Authorize(Roles = AppRoles.Admin)]
        [HttpPost("optimize")]
        public async Task<IActionResult> Optimize([FromBody] OptimizeRequest? request, CancellationToken ct)
        {
            var result = await _vrp.OptimizeAsync(request?.OrderIds, ct);
            return Ok(result);
        }

        // --- BULLETPROOF ID EXTRACTOR ---
        // This entirely bypasses ASP.NET Core's claim mangling and guarantees we get your User ID
        private int? GetAuthorizedUserId()
        {
            var claim = User.Claims.FirstOrDefault(c =>
                c.Type == ClaimTypes.NameIdentifier ||
                c.Type == "nameid" ||
                c.Type == "sub" ||
                c.Type == "id" ||
                c.Type.Contains("nameidentifier"));

            if (claim != null && int.TryParse(claim.Value, out int userId))
            {
                return userId;
            }
            return null;
        }

        // GET: api/WaterOrders
        [Authorize(Roles = AppRoles.AdminOrDriver)]
        [HttpGet]
        public async Task<IActionResult> GetWaterOrders()
        {
            var orders = await _context.WaterOrders.ToListAsync();

            var enrichedOrders = new List<object>();
            foreach (var o in orders)
            {
                string driverName = "Dispatch Operator Reviewing";
                string driverPhone = "+971 50 000 0000";

                if (o.AssignedDriverId.HasValue)
                {
                    var driver = await _context.Drivers.FindAsync(o.AssignedDriverId.Value);
                    if (driver != null)
                    {
                        driverName = driver.Name;
                        driverPhone = driver.Phone;
                    }
                }

                enrichedOrders.Add(new
                {
                    o.Id,
                    o.CustomerId,
                    o.VolumeGallons,
                    o.AssignedVehicleId,
                    o.AssignedDriverId,
                    o.DeliveryAddress,
                    o.CustomerPhone,
                    o.TargetLatitude,
                    o.TargetLongitude,
                    o.CurrentLatitude,
                    o.CurrentLongitude,
                    o.CalculatedDistanceKm,
                    o.GrossAmountAED,
                    o.CommissionDeductionAED,
                    o.DriverNetEarningsAED,
                    o.CustodyStatus,
                    o.OrderStatus,
                    o.OrderTimestamp,
                    o.HandoverTimestamp,
                    DriverName = driverName,
                    DriverPhone = driverPhone
                });
            }

            return Ok(enrichedOrders);
        }

        // GET: api/WaterOrders/my-orders
        [HttpGet("my-orders")]
        [Authorize]
        public async Task<IActionResult> GetMyOrders()
        {
            var userId = GetAuthorizedUserId();
            if (userId == null)
            {
                return Unauthorized(new { message = "Invalid token or user ID not found." });
            }

            var orders = await _context.WaterOrders
                .Where(o => o.CustomerId == userId.Value)
                .ToListAsync();

            var enrichedOrders = new List<object>();
            foreach (var o in orders)
            {
                string driverName = "Dispatch Operator Reviewing";
                string driverPhone = "+971 50 000 0000";

                if (o.AssignedDriverId.HasValue)
                {
                    var driver = await _context.Drivers.FindAsync(o.AssignedDriverId.Value);
                    if (driver != null)
                    {
                        driverName = driver.Name;
                        driverPhone = driver.Phone;
                    }
                }

                enrichedOrders.Add(new
                {
                    o.Id,
                    o.CustomerId,
                    o.VolumeGallons,
                    o.AssignedVehicleId,
                    o.AssignedDriverId,
                    o.DeliveryAddress,
                    o.CustomerPhone,
                    o.TargetLatitude,
                    o.TargetLongitude,
                    o.CurrentLatitude,
                    o.CurrentLongitude,
                    o.CalculatedDistanceKm,
                    o.GrossAmountAED,
                    o.CommissionDeductionAED,
                    o.DriverNetEarningsAED,
                    o.CustodyStatus,
                    o.OrderStatus,
                    o.OrderTimestamp,
                    o.HandoverTimestamp,
                    DriverName = driverName,
                    DriverPhone = driverPhone
                });
            }

            return Ok(enrichedOrders);
        }

        // GET: api/WaterOrders/config
        [HttpGet("config")]
        public async Task<IActionResult> GetSystemConfig()
        {
            var config = await _context.SystemConfigs.FirstOrDefaultAsync();
            if (config == null)
            {
                config = new SystemConfig();
                _context.SystemConfigs.Add(config);
                await _context.SaveChangesAsync();
            }
            return Ok(config);
        }

        // GET: api/WaterOrders/driver/{driverId}/active
        [Authorize(Roles = AppRoles.AdminOrDriver)]
        [HttpGet("driver/{driverId:int}/active")]
        public async Task<ActionResult<WaterOrder>> GetActiveDriverOrder(int driverId)
        {
            // WaterOrders.AssignedDriverId always holds a Drivers.Id. The route value is normally a Drivers.Id;
            // if no driver has that Id, treat it as a Users.Id and resolve the linked driver (email/phone).
            var possibleDriverIds = new List<int>();

            if (await _context.Drivers.AnyAsync(d => d.Id == driverId))
            {
                possibleDriverIds.Add(driverId);
            }
            else
            {
                var userAcc = await _context.Users.FindAsync(driverId);
                if (userAcc != null)
                {
                    string email = userAcc.Email?.Trim().ToLower() ?? "";
                    string phone = userAcc.PhoneNumber?.Trim() ?? "";
                    var matchDrv = await _context.Drivers.FirstOrDefaultAsync(d =>
                        (d.Email != null && d.Email.Trim().ToLower() == email) ||
                        (d.Phone != null && d.Phone.Trim() == phone));
                    if (matchDrv != null) possibleDriverIds.Add(matchDrv.Id);
                }
            }

            if (possibleDriverIds.Count == 0)
            {
                return NotFound(new { message = $"No active assignment found for driver ID {driverId}." });
            }

            var order = await _context.WaterOrders
                .FirstOrDefaultAsync(o => o.AssignedDriverId.HasValue && possibleDriverIds.Contains(o.AssignedDriverId.Value) &&
                    (o.OrderStatus == "Dispatched" || o.OrderStatus == "EnRoute" || o.OrderStatus == "Arrived"));

            if (order == null)
            {
                order = await _context.WaterOrders
                    .Where(o => o.AssignedDriverId.HasValue && possibleDriverIds.Contains(o.AssignedDriverId.Value) && o.OrderStatus != "Completed")
                    .OrderByDescending(o => o.Id)
                    .FirstOrDefaultAsync();
            }

            if (order == null)
            {
                return NotFound(new { message = $"No active assignment found for driver ID {driverId}." });
            }

            return Ok(order);
        }

        // POST: api/waterorders/calculate-fare
        [HttpPost("calculate-fare")]
        public async Task<IActionResult> CalculateFare([FromBody] FareCalculationRequest request)
        {
            var config = await _context.SystemConfigs.FirstOrDefaultAsync();
            if (config == null)
            {
                return StatusCode(500, "Core baseline pricing variables are uninitialized in system settings.");
            }

            decimal baseCalculation = config.BaseRate + (request.DistanceKm * config.PerKmRate);
            decimal grossTotal = baseCalculation * request.VolumeMultiplier;

            decimal commissionCut = grossTotal * (config.CompanyCommissionPercentage / 100m);
            decimal driverNet = grossTotal - commissionCut;

            return Ok(new
            {
                GrossAmountAED = Math.Round(grossTotal, 2),
                CommissionDeductionAED = Math.Round(commissionCut, 2),
                DriverNetEarningsAED = Math.Round(driverNet, 2)
            });
        }

        // PUT: api/waterorders/config
        [Authorize(Roles = AppRoles.Admin)]
        [HttpPut("config")]
        public async Task<IActionResult> UpdateSystemConfig([FromBody] SystemConfig updatedConfig)
        {
            var config = await _context.SystemConfigs.FirstOrDefaultAsync();
            if (config == null)
            {
                config = new SystemConfig();
                _context.SystemConfigs.Add(config);
            }

            config.BaseRate = updatedConfig.BaseRate;
            config.PerKmRate = updatedConfig.PerKmRate;
            config.CompanyCommissionPercentage = updatedConfig.CompanyCommissionPercentage;
            config.GeofenceZone = updatedConfig.GeofenceZone;
            config.ComplianceAlertThreshold = updatedConfig.ComplianceAlertThreshold;
            config.AutoBackupEnabled = updatedConfig.AutoBackupEnabled;

            var customers = await _context.Users.Where(u => u.Role == "Customer").ToListAsync();
            foreach (var customer in customers)
            {
                var notification = new Notification
                {
                    UserId = customer.Id,
                    Title = "📢 Tariff & System Policy Update",
                    Message = $"Operational pricing parameters have been adjusted. New Base Rate: {config.BaseRate} AED, Zone: {config.GeofenceZone}.",
                    CreatedAt = DateTime.UtcNow,
                    IsRead = false
                };
                _context.Notifications.Add(notification);
            }

            await _context.SaveChangesAsync();
            return Ok(new { message = "System pricing parameters & customer broadcast notifications updated successfully in SQL Server database." });
        }

        // POST: api/waterorders/create
        [HttpPost("create")]
        [Authorize] // <--- CRITICAL FIX: Secures the endpoint
        public async Task<IActionResult> CreateOrder([FromBody] WaterOrder order)
        {
            if (order == null) return BadRequest("Order dataset payload cannot be null.");

            var userId = GetAuthorizedUserId();
            if (userId == null)
            {
                return Unauthorized(new { message = "Unauthorized. Please log in." });
            }

            // CRITICAL FIX: Overwrite whatever ID the frontend sent with the securely verified JWT ID
            order.CustomerId = userId.Value;
            order.OrderTimestamp = DateTime.UtcNow;
            order.CustodyStatus = "PendingCollection";
            order.OrderStatus = "Pending";

            if (string.IsNullOrEmpty(order.DeliveryAddress) && Request.Headers.ContainsKey("X-Fallback-Address"))
            {
                order.DeliveryAddress = Request.Headers["X-Fallback-Address"];
            }

            _context.WaterOrders.Add(order);
            await _context.SaveChangesAsync();

            return Ok(new { Message = "Bulk water dispatch request logged successfully.", OrderId = order.Id });
        }

        // PUT: api/WaterOrders/5/dispatch
        [Authorize(Roles = AppRoles.Admin)]
        [HttpPut("{id:int}/dispatch")]
        public async Task<IActionResult> DispatchOrder(int id, [FromBody] DispatchAssignmentRequest request)
        {
            var order = await _context.WaterOrders.FindAsync(id);
            if (order == null)
            {
                return NotFound(new { message = $"Water order with ID {id} not found." });
            }

            var vehicle = await _context.Vehicles.FindAsync(request.AssignedVehicleId);
            if (vehicle == null)
            {
                return NotFound(new { message = $"Vehicle with ID {request.AssignedVehicleId} not found." });
            }

            if (!vehicle.IsCompliant)
            {
                return BadRequest(new { message = "Cannot dispatch non-compliant vehicle." });
            }

            // The order must go to a real, matching driver: by the provided driver ID, else by the vehicle's plate.
            Driver? driverProfile = null;

            if (request.AssignedDriverId > 0)
            {
                driverProfile = await _context.Drivers.FindAsync(request.AssignedDriverId);
                if (driverProfile == null)
                {
                    return NotFound(new { message = $"Driver with ID {request.AssignedDriverId} not found." });
                }
            }
            else if (!string.IsNullOrEmpty(vehicle.VehicleNumber))
            {
                string cleanPlate = vehicle.VehicleNumber.Trim().ToLower();
                driverProfile = await _context.Drivers.FirstOrDefaultAsync(d =>
                    (d.PlateNumber != null && d.PlateNumber.Trim().ToLower() == cleanPlate) ||
                    (d.VehicleAssignment != null && d.VehicleAssignment.Trim().ToLower().Contains(cleanPlate)));
            }

            if (driverProfile == null)
            {
                return BadRequest(new { message = "No matching driver found. Select a driver, or use a vehicle that is assigned to a driver (matching plate number)." });
            }

            int resolvedDriverId = driverProfile.Id;

            // Linked login account (if any) receives the in-app job notification.
            string safeEmail = driverProfile.Email?.Trim().ToLower() ?? "";
            string safePhone = driverProfile.Phone?.Trim() ?? "";
            var matchingUser = await _context.Users.FirstOrDefaultAsync(u =>
                (!string.IsNullOrEmpty(safeEmail) && u.Email != null && u.Email.ToLower().Trim() == safeEmail) ||
                (!string.IsNullOrEmpty(safePhone) && u.PhoneNumber != null && u.PhoneNumber.Trim() == safePhone));
            int? targetAuthUserId = matchingUser?.Id;

            order.AssignedVehicleId = request.AssignedVehicleId;
            order.AssignedDriverId = resolvedDriverId;
            order.OrderStatus = "Dispatched";
            vehicle.Status = "Dispatched";

            if (targetAuthUserId.HasValue)
            {
                var driverNotification = new Notification
                {
                    UserId = targetAuthUserId.Value,
                    Title = "New Job Assigned & Dispatched! 🚚",
                    Message = $"You have been assigned to bulk water order #ORD-{order.Id} using Vehicle #{vehicle.VehicleNumber}. Check your assignment details.",
                    CreatedAt = DateTime.UtcNow,
                    IsRead = false
                };
                _context.Notifications.Add(driverNotification);
            }

            var customerNotification = new Notification
            {
                UserId = order.CustomerId,
                Title = "Order Dispatched! 🚚",
                Message = $"Your bulk water order #ORD-{order.Id} is on the way via Vehicle #{vehicle.VehicleNumber}.",
                CreatedAt = DateTime.UtcNow,
                IsRead = false
            };
            _context.Notifications.Add(customerNotification);

            await _context.SaveChangesAsync();

            return Ok(new { message = $"Order {id} successfully dispatched. {(targetAuthUserId.HasValue ? $"Notification routed to Auth User ID {targetAuthUserId}." : "The assigned driver has no linked login account, so no notification was sent.")}" });
        }

        // PUT: api/WaterOrders/5/status
        [Authorize(Roles = AppRoles.AdminOrDriver)]
        [HttpPut("{id:int}/status")]
        public async Task<IActionResult> UpdateOrderStatus(int id, [FromBody] OrderStatusUpdateDto request)
        {
            var order = await _context.WaterOrders.FindAsync(id);
            if (order == null) return NotFound(new { message = $"Order {id} not found." });

            order.OrderStatus = request.Status;
            bool noDriverCredited = false;

            if (request.Status == "Completed")
            {
                order.CustodyStatus = "Pending Collection";

                if (order.AssignedVehicleId.HasValue)
                {
                    var vehicle = await _context.Vehicles.FindAsync(order.AssignedVehicleId.Value);
                    if (vehicle != null)
                    {
                        vehicle.Status = "Available";
                    }
                }

                // Credit only a real, verified driver: the assigned one, else the driver matched by the vehicle's plate.
                Driver? verifiedDriver = null;

                if (order.AssignedDriverId.HasValue)
                {
                    int assignedId = order.AssignedDriverId.Value;
                    verifiedDriver = await _context.Drivers.FindAsync(assignedId);

                    if (verifiedDriver == null)
                    {
                        // Legacy rows may hold a Users.Id: resolve the linked driver by email.
                        var userAcc = await _context.Users.FindAsync(assignedId);
                        if (userAcc != null && !string.IsNullOrEmpty(userAcc.Email))
                        {
                            string email = userAcc.Email.Trim().ToLower();
                            verifiedDriver = await _context.Drivers.FirstOrDefaultAsync(d => d.Email != null && d.Email.Trim().ToLower() == email);
                        }
                    }
                }

                if (verifiedDriver == null && order.AssignedVehicleId.HasValue)
                {
                    var assignedVehicle = await _context.Vehicles.FindAsync(order.AssignedVehicleId.Value);
                    if (assignedVehicle != null && !string.IsNullOrEmpty(assignedVehicle.VehicleNumber))
                    {
                        string plate = assignedVehicle.VehicleNumber.Trim().ToLower();
                        var matchingDriver = await _context.Drivers.FirstOrDefaultAsync(d =>
                            d.PlateNumber != null && d.PlateNumber.Trim().ToLower() == plate);

                        if (matchingDriver != null)
                        {
                            verifiedDriver = matchingDriver;
                        }
                    }
                }

                // No verified driver: complete the order but do not credit anyone (no fallback driver).
                var existingRecord = verifiedDriver == null
                    ? null
                    : await _context.DeliveryRecords
                        .FirstOrDefaultAsync(d => d.JobReference == $"J-{order.Id}" || d.JobReference.EndsWith($"-{order.Id:D2}"));

                if (verifiedDriver == null)
                {
                    noDriverCredited = true;
                }
                else if (existingRecord == null)
                {
                    string clientName = $"Client #{order.CustomerId}";
                    var customer = await _context.Users.FindAsync(order.CustomerId);
                    if (customer != null && !string.IsNullOrEmpty(customer.Email))
                    {
                        string emailHandle = customer.Email.Split('@')[0];
                        clientName = char.ToUpper(emailHandle[0]) + emailHandle.Substring(1);
                    }

                    var deliveryRecord = new DeliveryRecord
                    {
                        DriverId = verifiedDriver.Id,
                        JobReference = $"J-{DateTime.UtcNow:yyMMdd}-{order.Id:D2}",
                        ClientName = clientName,
                        ServiceDescription = $"Water Tanker Delivery ({order.VolumeGallons} Gallons)",
                        Location = order.DeliveryAddress ?? "Fujairah, UAE",
                        Amount = order.GrossAmountAED,
                        CompletedAt = DateTime.UtcNow,
                        Status = "Pending Collection"
                    };

                    _context.DeliveryRecords.Add(deliveryRecord);
                }
            }

            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = noDriverCredited
                    ? $"Order status successfully updated to {request.Status}. No driver is linked to this order, so no delivery record was credited."
                    : $"Order status successfully updated to {request.Status}."
            });
        }

        // PUT: api/WaterOrders/5/telemetry
        [Authorize(Roles = AppRoles.AdminOrDriver)]
        [HttpPut("{id:int}/telemetry")]
        public async Task<IActionResult> UpdateOrderTelemetry(int id, [FromBody] DriverTelemetryUpdateDto request)
        {
            var order = await _context.WaterOrders.FindAsync(id);
            if (order == null) return NotFound(new { message = $"Order {id} not found." });

            order.CurrentLatitude = request.Latitude;
            order.CurrentLongitude = request.Longitude;

            await _context.SaveChangesAsync();

            return Ok(new { message = "Live GPS telemetry coordinates updated successfully." });
        }
    }

    public class FareCalculationRequest
    {
        public decimal DistanceKm { get; set; }
        public decimal VolumeMultiplier { get; set; }
    }

    public class DispatchAssignmentRequest
    {
        public int AssignedVehicleId { get; set; }
        public int AssignedDriverId { get; set; }
    }

    public class OrderStatusUpdateDto
    {
        public string Status { get; set; } = string.Empty;
    }

    public class DriverTelemetryUpdateDto
    {
        public decimal Latitude { get; set; }
        public decimal Longitude { get; set; }
    }
}