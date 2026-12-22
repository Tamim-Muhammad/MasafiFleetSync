using Microsoft.AspNetCore.Authorization;
using MasafiFleetSync.API.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using MasafiFleetSync.API.Data;
using MasafiFleetSync.API.Models;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace MasafiFleetSync.API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = AppRoles.AdminOrDriver)]
    public class DriverDeliveriesController : ControllerBase
    {
        private readonly AppDbContext _context;

        public DriverDeliveriesController(AppDbContext context)
        {
            _context = context;
        }

        // Accepts a Drivers.Id, or falls back to a Users.Id matched to its driver record by email.
        private async Task<Driver?> ResolveDriverAsync(int id)
        {
            var driver = await _context.Drivers.FindAsync(id);
            if (driver != null) return driver;

            var user = await _context.Users.FindAsync(id);
            if (user == null || string.IsNullOrEmpty(user.Email)) return null;

            return await _context.Drivers.FirstOrDefaultAsync(d => d.Email.ToLower() == user.Email.ToLower());
        }

        // GET: api/DriverDeliveries/driver/5
        [HttpGet("driver/{id}")]
        public async Task<ActionResult<IEnumerable<DeliveryRecord>>> GetDriverDeliveries(int id)
        {
            var driver = await ResolveDriverAsync(id);
            if (driver == null) return Ok(new List<DeliveryRecord>());

            // Fetch live delivery records reflecting current settlement statuses from the database
            var deliveries = await _context.DeliveryRecords
                .Where(d => d.DriverId == driver.Id)
                .OrderByDescending(d => d.CompletedAt)
                .ToListAsync();

            return Ok(deliveries);
        }
    }
}