import { Navigate, useLocation } from 'react-router-dom';
import { getToken, getRole, roleGroup, clearSession } from '../../utils/authSession';

// Decodes the JWT expiry without verifying (the server verifies); used only to avoid opening
// dashboards with a token that has already expired.
const isExpired = (token) => {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return payload.exp ? payload.exp * 1000 <= Date.now() : false;
  } catch {
    return true;
  }
};

const HOME = { admin: '/admin/dashboard', driver: '/driver/dashboard', customer: '/customer/dashboard' };

const ProtectedRoute = ({ allow, children }) => {
  const location = useLocation();
  const token = getToken();

  if (!token || isExpired(token)) {
    if (token) clearSession();
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  const group = roleGroup(getRole());
  if (group !== allow) {
    return <Navigate to={HOME[group]} replace />;
  }

  return children;
};

export default ProtectedRoute;
