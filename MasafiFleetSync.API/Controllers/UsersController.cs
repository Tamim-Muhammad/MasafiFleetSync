using Microsoft.AspNetCore.Authorization;
using MasafiFleetSync.API.Services;
using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using MasafiFleetSync.API.Data;
using MasafiFleetSync.API.Models;
using System.Collections.Generic;
using System.Threading.Tasks;
using System;
using BCrypt.Net;

namespace MasafiFleetSync.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class UsersController : ControllerBase
    {
        private readonly AppDbContext _context;

        public UsersController(AppDbContext context)
        {
            _context = context;
        }

        // Admins may act on any user; everyone else only on their own account (JWT NameIdentifier).
        private bool CanAccessUser(int id) =>
            AppRoles.IsAdmin(User.FindFirstValue(ClaimTypes.Role)) ||
            User.FindFirstValue(ClaimTypes.NameIdentifier) == id.ToString();

        // 1. GET: api/Users
        [Authorize(Roles = AppRoles.Admin)]
        [HttpGet]
        public async Task<IActionResult> GetUsers()
        {
            // Projection deliberately omits PasswordHash.
            var users = await _context.Users
                .Select(u => new { u.Id, u.FullName, u.Email, u.PhoneNumber, u.Role, u.AccountStatus, u.FailedLoginAttempts, u.LockoutEnd, u.CreatedAt })
                .ToListAsync();
            return Ok(users);
        }

        private static object SafeUser(User u) => new
        {
            u.Id, u.FullName, u.Email, u.PhoneNumber, u.Role, u.AccountStatus, u.FailedLoginAttempts, u.LockoutEnd, u.CreatedAt
        };

        // 2. GET: api/Users/5
        [HttpGet("{id}")]
        public async Task<IActionResult> GetUser(int id)
        {
            if (!CanAccessUser(id)) return Forbid();
            var user = await _context.Users.FindAsync(id);
            if (user == null)
            {
                return NotFound(new { message = $"User with ID {id} not found." });
            }
            return Ok(SafeUser(user));
        }

        // 3. POST: api/Users
        [Authorize(Roles = AppRoles.Admin)]
        [HttpPost]
        public async Task<IActionResult> PostUser(User user)
        {
            bool emailExists = await _context.Users.AnyAsync(u => u.Email == user.Email.ToLower());
            if (emailExists)
            {
                return BadRequest(new { message = $"A user account with email '{user.Email}' already exists." });
            }

            // Securely hash password using BCrypt
            if (!string.IsNullOrEmpty(user.PasswordHash))
            {
                user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(user.PasswordHash);
            }
            else
            {
                user.PasswordHash = BCrypt.Net.BCrypt.HashPassword("DefaultPassword123!");
            }

            user.Email = user.Email.ToLower();
            user.FullName = string.IsNullOrEmpty(user.FullName) ? "New Staff User" : user.FullName;
            user.AccountStatus = string.IsNullOrEmpty(user.AccountStatus) ? "Active" : user.AccountStatus;
            user.Role = string.IsNullOrEmpty(user.Role) ? "Dispatcher / Operator" : user.Role;

            // Safely generate a unique phone number using standard Substring to prevent unique index constraint violations
            string ticks = DateTime.UtcNow.Ticks.ToString();
            user.PhoneNumber = string.IsNullOrEmpty(user.PhoneNumber) || user.PhoneNumber == "0000000000"
                ? "9" + ticks.Substring(ticks.Length - 9)
                : user.PhoneNumber;

            bool phoneExists = await _context.Users
                .AnyAsync(u => u.PhoneNumber == user.PhoneNumber);

            if (phoneExists)
            {
                return Conflict(new { message = $"Phone number '{user.PhoneNumber}' is already registered." });
            }

            _context.Users.Add(user);
            await _context.SaveChangesAsync();

            // Automatically provision a corresponding Driver record if the registered role is a Driver
            if (user.Role.Equals("Driver", StringComparison.OrdinalIgnoreCase))
            {
                // FIXED: Changed d.Id == user.Id to check by Email to prevent cross-wiring
                bool driverExists = await _context.Drivers.AnyAsync(d => d.Email.ToLower() == user.Email.ToLower());
                if (!driverExists)
                {
                    var driverRecord = new Driver
                    {
                        // FIXED: Removed "Id = user.Id" to stop forcing mismatched IDs and let SQL auto-increment handle it
                        Name = user.FullName,
                        Email = user.Email,
                        Phone = user.PhoneNumber,
                        LicenseNumber = $"DL-{user.Id:D5}",
                        Status = "Active",
                        ComplianceStatus = "Non-Compliant"
                    };
                    _context.Drivers.Add(driverRecord);
                    await _context.SaveChangesAsync();
                }
            }

            return CreatedAtAction(nameof(GetUser), new { id = user.Id }, SafeUser(user));
        }

        // 4. PUT: api/Users/5
        [Authorize(Roles = AppRoles.Admin)]
        [HttpPut("{id}")]
        public async Task<IActionResult> PutUser(int id, [FromBody] UserUpdateRequest request)
        {
            if (request.Id != 0 && id != request.Id)
            {
                return BadRequest(new { message = "ID mismatch between route parameter and request body data." });
            }

            var existing = await _context.Users.FindAsync(id);
            if (existing == null)
            {
                return NotFound(new { message = $"User with ID {id} no longer exists." });
            }

            // PasswordHash (and lockout/audit fields) are never taken from the client.
            if (!string.IsNullOrWhiteSpace(request.FullName)) existing.FullName = request.FullName;
            if (!string.IsNullOrWhiteSpace(request.Email)) existing.Email = request.Email.ToLower();
            if (!string.IsNullOrWhiteSpace(request.PhoneNumber)) existing.PhoneNumber = request.PhoneNumber;
            if (!string.IsNullOrWhiteSpace(request.Role)) existing.Role = request.Role;
            if (!string.IsNullOrWhiteSpace(request.AccountStatus)) existing.AccountStatus = request.AccountStatus;

            await _context.SaveChangesAsync();

            return Ok(new { message = "User profile configuration updated successfully." });
        }

        // 5. PUT: api/Users/5/profile (Persistent Name and Email Update with duplicate-email prevention & error handling)
        [HttpPut("{id}/profile")]
        public async Task<IActionResult> UpdateProfile(int id, [FromBody] UpdateProfileRequest request)
        {
            if (!CanAccessUser(id)) return Forbid();
            var user = await _context.Users.FindAsync(id);
            if (user == null)
            {
                return NotFound(new { message = $"User with ID {id} not found." });
            }

            if (!string.IsNullOrEmpty(request.Email))
            {
                string targetEmail = request.Email.ToLower();
                bool emailExists = await _context.Users.AnyAsync(u => u.Email == targetEmail && u.Id != id);
                if (emailExists)
                {
                    return BadRequest(new { message = "This email address is already registered by another user." });
                }
                user.Email = targetEmail;
            }

            user.FullName = request.FullName;

            // FIXED: Sync with Driver record by matching EMAIL, NOT ID. This stops Tamim from overwriting Khalid's name.
            var driver = await _context.Drivers.FirstOrDefaultAsync(d => d.Email.ToLower() == user.Email.ToLower());
            if (driver != null)
            {
                driver.Name = request.FullName;
                if (!string.IsNullOrEmpty(request.Email))
                {
                    driver.Email = request.Email.ToLower();
                }
            }

            try
            {
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Database error while updating profile.", details = ex.InnerException?.Message ?? ex.Message });
            }

            return Ok(new { message = "Profile updated successfully in database." });
        }

        // 6. PUT: api/Users/5/password
        [HttpPut("{id}/password")]
        public async Task<IActionResult> UpdatePassword(int id, [FromBody] UpdatePasswordRequest request)
        {
            if (!CanAccessUser(id)) return Forbid();
            var user = await _context.Users.FindAsync(id);
            if (user == null)
            {
                return NotFound(new { message = $"User with ID {id} not found." });
            }

            // The current password is always required (recovery goes through api/Auth/forgot-password + reset-password).
            if (string.IsNullOrWhiteSpace(request.CurrentPassword))
            {
                return BadRequest(new { message = "Current password is required." });
            }
            if (string.IsNullOrWhiteSpace(request.NewPassword) || request.NewPassword.Length < 8)
            {
                return BadRequest(new { message = "New password must be at least 8 characters." });
            }

            bool currentValid;
            try { currentValid = BCrypt.Net.BCrypt.Verify(request.CurrentPassword, user.PasswordHash); }
            catch { currentValid = false; }
            if (!currentValid)
            {
                return BadRequest(new { message = "The current password provided is incorrect." });
            }

            user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.NewPassword);
            await _context.SaveChangesAsync();

            return Ok(new { message = "Password updated successfully in database." });
        }

        // 7. DELETE: api/Users/5
        [Authorize(Roles = AppRoles.Admin)]
        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteUser(int id)
        {
            var user = await _context.Users.FindAsync(id);
            if (user == null)
            {
                return NotFound(new { message = $"User with ID {id} not found." });
            }

            _context.Users.Remove(user);
            await _context.SaveChangesAsync();

            return Ok(new { message = $"User account profile for {user.FullName} successfully deleted." });
        }
    }

    public class UpdatePasswordRequest
    {
        public string CurrentPassword { get; set; } = string.Empty;
        public string NewPassword { get; set; } = string.Empty;
    }

    public class UserUpdateRequest
    {
        public int Id { get; set; }
        public string? FullName { get; set; }
        public string? Email { get; set; }
        public string? PhoneNumber { get; set; }
        public string? Role { get; set; }
        public string? AccountStatus { get; set; }
    }

    public class UpdateProfileRequest
    {
        public string FullName { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
    }
}