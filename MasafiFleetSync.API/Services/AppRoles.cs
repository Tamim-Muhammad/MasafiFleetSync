namespace MasafiFleetSync.API.Services
{
    // Exact strings stored in Users.Role (and therefore in the JWT role claim).
    public static class AppRoles
    {
        public const string Admin = "Super Admin,SuperAdmin,Compliance Manager,Dispatcher / Operator";
        public const string AdminOrDriver = Admin + ",Driver";

        public static bool IsAdmin(string? role) =>
            !string.IsNullOrEmpty(role) && Admin.Split(',').Any(r => r.Trim().Equals(role, StringComparison.OrdinalIgnoreCase));
    }
}
