using BCrypt.Net;
using MasafiFleetSync.API.Data;
using MasafiFleetSync.API.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using System.Net;
using System.Net.Mail;
using System.Collections.Concurrent;
using System.Security.Cryptography;

namespace MasafiFleetSync.API.Controllers
{
    public class ChangePasswordRequest
    {
        public int UserId { get; set; }
        public string CurrentPassword { get; set; } = string.Empty;
        public string NewPassword { get; set; } = string.Empty;
    }

    public class ForgotPasswordRequest
    {
        public string Email { get; set; } = string.Empty;
    }

    public class ResetPasswordRequest
    {
        public string Email { get; set; } = string.Empty;
        public string Otp { get; set; } = string.Empty;
        public string NewPassword { get; set; } = string.Empty;
    }

    public class VerifyOtpRequest
    {
        public string Email { get; set; } = string.Empty;
        public string Otp { get; set; } = string.Empty;
    }

    public class SendOtpRequest
    {
        public string Email { get; set; } = string.Empty;
    }

    [Route("api/[controller]")]
    [ApiController]
    public class AuthController : ControllerBase
    {
        private readonly AppDbContext _context;
        private readonly IConfiguration _configuration;

        // In-memory temporary store for active OTP codes made public so DriversController can access it
        public static readonly ConcurrentDictionary<string, (string Code, DateTime ExpiresAt)> OtpStorage = new();

        // Wrong-attempt counters for password-reset codes (keyed like OtpStorage "reset:<email>")
        private static readonly ConcurrentDictionary<string, int> ResetAttempts = new();
        private const int MaxResetAttempts = 5;
        private const int MaxLoginAttempts = 5;
        private const int LockoutMinutes = 15;

        // Shared by customer and driver registration. Only a real, unexpired emailed code is accepted.
        internal static bool IsOtpValid(string emailKey, string? code)
        {
            if (string.IsNullOrWhiteSpace(code)) return false;
            return OtpStorage.TryGetValue(emailKey, out var stored)
                && stored.Code == code.Trim()
                && stored.ExpiresAt > DateTime.UtcNow;
        }

        public AuthController(AppDbContext context, IConfiguration configuration)
        {
            _context = context;
            _configuration = configuration;
        }

        // --- SEND OTP ENDPOINT ---
        [HttpPost("send-otp")]
        public async Task<IActionResult> SendOtp([FromBody] SendOtpRequest request)
        {
            if (string.IsNullOrEmpty(request.Email) || !request.Email.Contains("@"))
            {
                return BadRequest(new { message = "Invalid email address." });
            }

            // Generate random 6-digit OTP
            string otpCode = new Random().Next(100000, 999999).ToString();
            OtpStorage[request.Email.ToLower()] = (otpCode, DateTime.UtcNow.AddMinutes(10));

            // Configured through user-secrets (or environment variables); never commit these values
            string senderEmail = _configuration["Smtp:Email"] ?? string.Empty;
            string appPassword = _configuration["Smtp:AppPassword"] ?? string.Empty;

            try
            {
                // 587 (STARTTLS) is required: SmtpClient does not support implicit TLS on port 465
                using var smtpClient = new SmtpClient("smtp.gmail.com", 587)
                {
                    DeliveryMethod = SmtpDeliveryMethod.Network,
                    UseDefaultCredentials = false,
                    Credentials = new NetworkCredential(senderEmail, appPassword),
                    EnableSsl = true,
                    Timeout = 10000
                };

                using var mailMessage = new MailMessage
                {
                    From = new MailAddress(senderEmail, "Masafi Fleet Sync"),
                    Subject = "Your Registration Verification OTP Code",
                    Body = $"Hello,\n\nYour verification code for Masafi Fleet Sync is: {otpCode}\n\nIt is valid for 10 minutes.",
                    IsBodyHtml = false,
                };

                mailMessage.To.Add(request.Email.ToLower());

                // SmtpClient.Timeout is ignored by async sends, so enforce the same limit with a token
                using var timeout = new CancellationTokenSource(smtpClient.Timeout);
                await smtpClient.SendMailAsync(mailMessage, timeout.Token);

                return Ok(new { message = $"Verification code successfully sent to {request.Email}" });
            }
            catch (Exception ex)
            {
                OtpStorage.TryRemove(request.Email.ToLower(), out _);
                Console.WriteLine($"[OTP EMAIL FAILED] Email: {request.Email} | Error: {ex.Message}");
                return StatusCode(500, new { message = "Could not send the verification email. Please try again shortly." });
            }
        }

        // --- VERIFY OTP (non-consuming check, e.g. confirming a new email on a profile) ---
        [HttpPost("verify-otp")]
        public IActionResult VerifyOtp([FromBody] VerifyOtpRequest request)
        {
            string email = (request.Email ?? string.Empty).Trim().ToLower();
            string key = "verify:" + email;
            int attempts = ResetAttempts.GetValueOrDefault(key);
            if (attempts >= MaxResetAttempts)
            {
                OtpStorage.TryRemove(email, out _);
                ResetAttempts.TryRemove(key, out _);
                return BadRequest(new { message = "Invalid or expired verification code." });
            }
            if (!IsOtpValid(email, request.Otp))
            {
                ResetAttempts[key] = attempts + 1;
                return BadRequest(new { message = "Invalid or expired verification code." });
            }
            ResetAttempts.TryRemove(key, out _);
            return Ok(new { message = "Verification code confirmed." });
        }

        // --- REGISTRATION ---
        [HttpPost("register")]
        public async Task<IActionResult> Register([FromBody] RegisterRequest request)
        {
            if (!ModelState.IsValid) return BadRequest(ModelState);

            // Verify OTP from temporary store (a real emailed code is required)
            string emailKey = request.Email.ToLower();
            bool isValidOtp = IsOtpValid(emailKey, request.VerificationCode);

            if (!isValidOtp)
            {
                return BadRequest(new { message = "Invalid or expired verification code." });
            }

            if (await _context.Users.AnyAsync(u => u.Email == emailKey))
                return BadRequest(new { message = "Email already registered." });

            string passwordHash = BCrypt.Net.BCrypt.HashPassword(request.Password);

            var newUser = new User
            {
                FullName = request.FullName,
                Email = emailKey,
                PhoneNumber = request.PhoneNumber,
                PasswordHash = passwordHash,
                Role = "Customer",
                AccountStatus = "Active"
            };

            _context.Users.Add(newUser);
            await _context.SaveChangesAsync();

            // Clear OTP once used successfully
            OtpStorage.TryRemove(emailKey, out _);

            return Ok(new { message = "Registration successful! You can now log in." });
        }

        // --- LOGIN ---
        [HttpPost("login")]
        public async Task<IActionResult> Login([FromBody] LoginRequest request)
        {
            var user = await _context.Users.FirstOrDefaultAsync(u =>
                u.Email == request.Email.ToLower() || u.PhoneNumber == request.Email);

            if (user == null)
            {
                return Unauthorized(new { message = "Invalid credentials." });
            }

            // Brute-force lockout (US#20): refuse while locked, before any password check.
            if (user.LockoutEnd.HasValue)
            {
                if (user.LockoutEnd.Value > DateTime.UtcNow)
                {
                    int minutesLeft = (int)Math.Ceiling((user.LockoutEnd.Value - DateTime.UtcNow).TotalMinutes);
                    return StatusCode(423, new { message = $"Too many failed login attempts. Account locked. Try again in {minutesLeft} minute(s)." });
                }
                // Lock has expired: start fresh.
                user.LockoutEnd = null;
                user.FailedLoginAttempts = 0;
            }

            bool isPasswordValid;
            try
            {
                isPasswordValid = BCrypt.Net.BCrypt.Verify(request.Password ?? string.Empty, user.PasswordHash ?? string.Empty);
            }
            catch
            {
                // Stored value is not a valid BCrypt hash (e.g. legacy plaintext row): never matches.
                isPasswordValid = false;
            }

            if (!isPasswordValid)
            {
                user.FailedLoginAttempts++;
                if (user.FailedLoginAttempts >= MaxLoginAttempts)
                {
                    user.LockoutEnd = DateTime.UtcNow.AddMinutes(LockoutMinutes);
                    user.FailedLoginAttempts = 0;
                }
                await _context.SaveChangesAsync();
                return Unauthorized(new { message = "Invalid credentials." });
            }

            if (user.FailedLoginAttempts != 0 || user.LockoutEnd != null)
            {
                user.FailedLoginAttempts = 0;
                user.LockoutEnd = null;
                await _context.SaveChangesAsync();
            }

            // 1. Block new registrations waiting for initial approval
            if (user.AccountStatus == "Pending Approval")
            {
                return Unauthorized(new { message = "Your account is currently pending admin approval. Please wait for verification." });
            }

            // Fetch matching driver record to map the correct driverId and profile image
            var driverRecord = await _context.Drivers.FirstOrDefaultAsync(d => d.Email.ToLower() == user.Email.ToLower());

            // 2. Allow Drivers with Compliance/License Suspensions to login so they can access the upload portal
            if (user.AccountStatus == "Suspended" && string.Equals(user.Role, "Driver", StringComparison.OrdinalIgnoreCase))
            {
                var restrictedToken = GenerateJwtToken(user);
                return Ok(new
                {
                    token = restrictedToken,
                    role = user.Role,
                    accountStatus = user.AccountStatus,
                    requiresComplianceUpload = true,
                    user = new
                    {
                        id = user.Id,
                        driverId = driverRecord?.Id,
                        fullName = driverRecord?.Name ?? user.FullName,
                        email = user.Email,
                        profileImage = driverRecord?.ProfileImage ?? "default_profile.png"
                    },
                    message = "Login successful. Please upload renewed compliance documents."
                });
            }

            // 3. Block regular or manually banned accounts
            if (user.AccountStatus != "Active")
            {
                return Unauthorized(new { message = "Account is inactive or suspended. Please contact support." });
            }

            var token = GenerateJwtToken(user);

            return Ok(new
            {
                token = token,
                role = user.Role,
                user = new
                {
                    id = user.Id,
                    driverId = driverRecord?.Id,
                    fullName = driverRecord?.Name ?? user.FullName,
                    email = user.Email,
                    profileImage = driverRecord?.ProfileImage ?? "default_profile.png"
                },
                message = "Login successful."
            });
        }

        // --- PASSWORD CHANGE ENDPOINT ---
        [HttpPost("change-password")]
        [Microsoft.AspNetCore.Authorization.Authorize]
        public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordRequest request)
        {
            if (User.FindFirstValue(ClaimTypes.NameIdentifier) != request.UserId.ToString())
            {
                return Forbid();
            }

            var user = await _context.Users.FindAsync(request.UserId);
            if (user == null)
            {
                return NotFound(new { message = "User not found." });
            }

            bool isValid;
            try
            {
                isValid = BCrypt.Net.BCrypt.Verify(request.CurrentPassword ?? string.Empty, user.PasswordHash ?? string.Empty);
            }
            catch
            {
                isValid = false; // not a BCrypt hash: no plaintext comparison
            }

            if (!isValid)
            {
                return BadRequest(new { message = "Current password is incorrect." });
            }

            user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.NewPassword);

            _context.Users.Update(user);
            await _context.SaveChangesAsync();

            return Ok(new { message = "Password updated successfully." });
        }

        // --- FORGOT PASSWORD: STEP 1 (request reset OTP) ---
        // Always answers the same way for known/unknown emails so account existence is not revealed.
        [HttpPost("forgot-password")]
        public async Task<IActionResult> ForgotPassword([FromBody] ForgotPasswordRequest request)
        {
            string email = (request.Email ?? string.Empty).Trim().ToLower();
            if (string.IsNullOrEmpty(email) || !email.Contains("@"))
            {
                return BadRequest(new { message = "Enter a valid email address." });
            }

            var user = await _context.Users.FirstOrDefaultAsync(u => u.Email == email);
            if (user != null)
            {
                string otpCode = RandomNumberGenerator.GetInt32(0, 1_000_000).ToString("D6");
                string key = ResetKey(email);
                OtpStorage[key] = (otpCode, DateTime.UtcNow.AddMinutes(10));
                ResetAttempts.TryRemove(key, out _);

                try
                {
                    await SendResetEmailAsync(email, otpCode);
                }
                catch (Exception ex)
                {
                    OtpStorage.TryRemove(key, out _);
                    Console.WriteLine($"[RESET OTP EMAIL FAILED] Email: {email} | Error: {ex.Message}");
                    return StatusCode(500, new { message = "Could not send the verification email. Please try again later." });
                }
            }

            return Ok(new { message = "If an account exists for that email, a verification code has been sent." });
        }

        // --- FORGOT PASSWORD: STEP 2 (verify OTP and set new password) ---
        // Never accepts the "123456" dev bypass; max 5 wrong attempts per issued code.
        [HttpPost("reset-password")]
        public async Task<IActionResult> ResetPassword([FromBody] ResetPasswordRequest request)
        {
            string email = (request.Email ?? string.Empty).Trim().ToLower();
            string otp = (request.Otp ?? string.Empty).Trim();

            if (string.IsNullOrEmpty(email) || string.IsNullOrEmpty(otp))
            {
                return BadRequest(new { message = "Email and verification code are required." });
            }
            if (string.IsNullOrEmpty(request.NewPassword) || request.NewPassword.Length < 8)
            {
                return BadRequest(new { message = "Password must be at least 8 characters." });
            }

            const string invalid = "Invalid or expired verification code.";
            string key = ResetKey(email);

            if (!OtpStorage.TryGetValue(key, out var stored) || stored.ExpiresAt <= DateTime.UtcNow)
            {
                OtpStorage.TryRemove(key, out _);
                ResetAttempts.TryRemove(key, out _);
                return BadRequest(new { message = invalid });
            }

            int attempts = ResetAttempts.GetValueOrDefault(key);
            if (attempts >= MaxResetAttempts)
            {
                OtpStorage.TryRemove(key, out _);
                ResetAttempts.TryRemove(key, out _);
                return BadRequest(new { message = invalid });
            }

            bool match = CryptographicOperations.FixedTimeEquals(
                Encoding.UTF8.GetBytes(stored.Code),
                Encoding.UTF8.GetBytes(otp));
            if (!match)
            {
                ResetAttempts[key] = attempts + 1;
                return BadRequest(new { message = invalid });
            }

            var user = await _context.Users.FirstOrDefaultAsync(u => u.Email == email);
            if (user == null)
            {
                return BadRequest(new { message = invalid });
            }

            user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.NewPassword);
            user.FailedLoginAttempts = 0;
            user.LockoutEnd = null;
            await _context.SaveChangesAsync();

            OtpStorage.TryRemove(key, out _);
            ResetAttempts.TryRemove(key, out _);

            return Ok(new { message = "Password reset successful. You can now log in." });
        }

        // Reset codes live in OtpStorage under a separate key so they never mix with registration codes.
        private static string ResetKey(string email) => "reset:" + email;

        // Same Gmail SMTP settings as send-otp (Smtp:Email / Smtp:AppPassword from configuration).
        private async Task SendResetEmailAsync(string toEmail, string otpCode)
        {
            string senderEmail = _configuration["Smtp:Email"] ?? string.Empty;
            string appPassword = _configuration["Smtp:AppPassword"] ?? string.Empty;

            using var smtpClient = new SmtpClient("smtp.gmail.com", 587)
            {
                DeliveryMethod = SmtpDeliveryMethod.Network,
                UseDefaultCredentials = false,
                Credentials = new NetworkCredential(senderEmail, appPassword),
                EnableSsl = true,
                Timeout = 10000
            };

            using var mailMessage = new MailMessage
            {
                From = new MailAddress(senderEmail, "Masafi Fleet Sync"),
                Subject = "Your Password Reset Code",
                Body = $"Hello,\n\nYour password reset code for Masafi Fleet Sync is: {otpCode}\n\nIt is valid for 10 minutes. If you did not request this, you can ignore this email.",
                IsBodyHtml = false,
            };
            mailMessage.To.Add(toEmail);

            using var timeout = new CancellationTokenSource(smtpClient.Timeout);
            await smtpClient.SendMailAsync(mailMessage, timeout.Token);
        }

        // --- HELPER: JWT GENERATION ---
        private string GenerateJwtToken(User user)
        {
            var claims = new[]
            {
                new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
                new Claim(ClaimTypes.Email, user.Email),
                new Claim(ClaimTypes.Role, user.Role)
            };

            var jwtKey = _configuration["Jwt:Key"] ?? "YourSuperSecretKeyMustBeAtLeast32CharactersLong";
            var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey));
            var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

            var token = new JwtSecurityToken(
                issuer: _configuration["Jwt:Issuer"],
                audience: _configuration["Jwt:Audience"],
                claims: claims,
                expires: DateTime.UtcNow.AddDays(1),
                signingCredentials: creds
            );

            return new JwtSecurityTokenHandler().WriteToken(token);
        }
    }
}