import React, { useState, useRef, useEffect } from 'react';
import { getToken } from '../../utils/authSession';
import { useNavigate, useLocation } from 'react-router-dom';
import { Search, Bell, ChevronDown, User, Settings, Shield, Clock } from 'lucide-react';

const CustomerDashboardHeader = ({ title }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Live Notifications State
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  // Dynamic User State
  const [userName, setUserName] = useState('Muhammad');

  const dropdownRef = useRef(null);
  const notifRef = useRef(null);
  const navigate = useNavigate();

  // Function to sync user name from storage
  const syncUserName = () => {
    try {
      const storedUser = JSON.parse(localStorage.getItem('user') || sessionStorage.getItem('user') || '{}');
      if (storedUser.fullName) {
        setUserName(storedUser.fullName);
      } else if (storedUser.name) {
        setUserName(storedUser.name);
      }
    } catch (err) {
      console.error("Failed to parse user session for header", err);
    }
  };

  // Load user details from storage on mount and listen for updates
  useEffect(() => {
    syncUserName();

    // Listen for custom profile update events or cross-tab storage changes
    window.addEventListener('storage', syncUserName);
    return () => {
      window.removeEventListener('storage', syncUserName);
    };
  }, []);

  // Fetch live notifications from backend API and admin broadcasts
  useEffect(() => {
    const fetchNotifications = async () => {
      try {
        const storedUser = JSON.parse(localStorage.getItem('user') || sessionStorage.getItem('user') || '{}');
        const customerId = storedUser.id || storedUser.userId || 1;
        const token = getToken();

        // 1. Fetch backend API notifications securely
        const response = await fetch(`http://localhost:5191/api/Notifications/${customerId}`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        
        let backendNotifs = [];
        if (response.ok) {
          const data = await response.json();
          if (Array.isArray(data)) backendNotifs = data;
        }

        // 2. Fetch admin broadcasts from localStorage
        const rawBroadcasts = JSON.parse(localStorage.getItem('admin_system_broadcasts') || '[]');
        const customerBroadcasts = rawBroadcasts
          .filter(a => !a.audience || a.audience.includes('All') || a.audience.includes('Customer') || a.audience.includes('Portals'))
          .map(a => ({
            id: `broadcast-${a.id}`,
            title: `[Announcement] ${a.title}`,
            message: a.message,
            createdAt: new Date().toISOString(),
            isRead: false
          }));

        // Retrieve read broadcast IDs stored permanently in localStorage
        const readBroadcasts = JSON.parse(localStorage.getItem('customer_read_broadcasts') || '[]');
        const markedBroadcasts = customerBroadcasts.map(b => ({
          ...b,
          isRead: readBroadcasts.includes(b.id) ? true : b.isRead
        }));

        const combined = [...markedBroadcasts, ...backendNotifs];
        setNotifications(combined);
        setUnreadCount(combined.filter(n => !n.isRead).length);
      } catch (err) {
        console.error("Failed to fetch customer notifications from backend:", err);
      }
    };

    fetchNotifications();
    const interval = setInterval(fetchNotifications, 5000);
    return () => clearInterval(interval);
  }, []);

  // Professional UX: Mark notifications as read permanently when the popover opens
  const handleOpenNotifications = async () => {
    const nextState = !isNotifOpen;
    setIsNotifOpen(nextState);
    setIsOpen(false);

    if (nextState && unreadCount > 0) {
      setUnreadCount(0);
      
      // Save all current broadcast IDs into localStorage so they stay read permanently
      const currentRead = JSON.parse(localStorage.getItem('customer_read_broadcasts') || '[]');
      const broadcastIds = notifications
        .filter(n => String(n.id).startsWith('broadcast-'))
        .map(n => n.id);
      
      const mergedRead = Array.from(new Set([...currentRead, ...broadcastIds]));
      localStorage.setItem('customer_read_broadcasts', JSON.stringify(mergedRead));

      // Also call backend to mark database notifications as read securely
      try {
        const storedUser = JSON.parse(localStorage.getItem('user') || sessionStorage.getItem('user') || '{}');
        const customerId = storedUser.id || storedUser.userId || 1;
        const token = getToken();
        
        await fetch(`http://localhost:5191/api/Notifications/${customerId}/read`, {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
      } catch (err) {
        console.error("Failed to sync read status with backend:", err);
      }

      // Update local state to reflect read status
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
    }
  };

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setIsNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Smart Search: Route to different pages based on the search query prefix/keywords
  const handleSearchSubmit = (e) => {
    if (e.key === 'Enter' && searchQuery.trim() !== '') {
      const query = searchQuery.trim().toLowerCase();
      
      if (query.includes('cnt') || query.includes('lease') || query.includes('contract')) {
        navigate(`/customer/dashboard/my-leases?search=${encodeURIComponent(searchQuery)}`);
      } else if (query.includes('address') || query.includes('pin') || query.includes('yard')) {
        navigate(`/customer/dashboard/addresses?search=${encodeURIComponent(searchQuery)}`);
      } else {
        // Default to orders & deliveries
        navigate(`/customer/dashboard/my-orders?search=${encodeURIComponent(searchQuery)}`);
      }
      
      setSearchQuery('');
    }
  };

  // ---------------------------------------------------------------------------
  // UI only below this line: page-aware heading instead of a fixed "Dashboard"
  // ---------------------------------------------------------------------------
  const location = useLocation();
  const DASHBOARD_ROOT = '/customer/dashboard';
  const isDashboardHome = location.pathname.replace(/\/+$/, '') === DASHBOARD_ROOT;

  // Friendly names for known routes; anything else is turned from "order-water" into "Order Water"
  const PAGE_LABELS = {
    order: 'Order Water',
    rentals: 'Vehicle Rentals',
    'my-orders': 'My Orders',
    'my-leases': 'My Leases',
    track: 'Track Delivery',
    addresses: 'Saved Addresses',
    profile: 'My Profile',
    settings: 'Settings',
    security: 'Security',
  };
  const lastSegment = location.pathname.replace(/\/+$/, '').split('/').pop() || '';
  const pageLabel =
    PAGE_LABELS[lastSegment] ||
    lastSegment
      .split('-')
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');

  const initials = (userName || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('');

  return (
    <header className="bg-white border-b border-gray-200 pl-16 pr-4 sm:pr-8 lg:pl-8 min-h-[76px] flex justify-between items-center relative z-40 font-sans">
      {/* Left: plain page name on the dashboard home (the page has its own welcome banner),
          breadcrumb everywhere else */}
      <div className="min-w-0">
        {isDashboardHome ? (
          <h2 className="text-base font-semibold text-gray-900">{title || 'Dashboard'}</h2>
        ) : (
          <nav aria-label="Breadcrumb">
            <ol className="flex items-center gap-2 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => navigate(DASHBOARD_ROOT)}
                  className="text-gray-500 hover:text-[#0B2A4D] transition-colors cursor-pointer"
                >
                  {title || 'Dashboard'}
                </button>
              </li>
              <li className="text-gray-300" aria-hidden="true">/</li>
              <li className="font-semibold text-gray-900 truncate" aria-current="page">
                {pageLabel}
              </li>
            </ol>
          </nav>
        )}
      </div>

      <div className="flex items-center gap-5">
        {/* Search Bar */}
        <div className="relative hidden md:block">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={17} />
          <input
            type="text"
            placeholder="Search orders, leases, addresses..."
            aria-label="Search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={handleSearchSubmit}
            className="pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 placeholder:text-gray-400 transition focus:bg-white focus:outline-none focus:border-[#0B2A4D] focus:ring-2 focus:ring-[#0B2A4D]/20 w-72"
          />
        </div>

        {/* Notifications Popover Wrapper */}
        <div className="relative" ref={notifRef}>
          <button
            onClick={handleOpenNotifications}
            aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
            className="relative flex h-10 w-10 items-center justify-center rounded-xl text-gray-500 hover:bg-gray-100 hover:text-[#0B2A4D] transition cursor-pointer"
          >
            <Bell size={20} />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-red-500 text-white text-[10px] font-bold ring-2 ring-white">
                {unreadCount}
              </span>
            )}
          </button>

          {isNotifOpen && (
            <div className="absolute right-0 mt-3 w-80 bg-white rounded-2xl shadow-xl border border-gray-200 z-50 overflow-hidden">
              <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
                <span className="font-semibold text-gray-900 text-sm">Notifications</span>
                <span className="text-xs text-gray-500">
                  {unreadCount === 0 ? 'All caught up' : `${unreadCount} new`}
                </span>
              </div>
              <div className="divide-y divide-gray-100 max-h-80 overflow-y-auto">
                {notifications.length === 0 ? (
                  <div className="px-6 py-10 text-center">
                    <Bell size={22} className="mx-auto text-gray-300" />
                    <p className="mt-2 text-sm text-gray-500">No notifications yet</p>
                  </div>
                ) : (
                  notifications.map((notif) => (
                    <div
                      key={notif.id}
                      onClick={() => navigate('/customer/dashboard/track')}
                      className="px-4 py-3 hover:bg-gray-50 transition cursor-pointer"
                    >
                      <p className="text-sm font-medium text-gray-900">{notif.title}</p>
                      <p className="mt-0.5 text-xs text-gray-500 leading-relaxed">{notif.message}</p>
                      <span className="mt-1.5 text-[11px] text-gray-400 flex items-center gap-1">
                        <Clock size={11} /> {new Date(notif.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Profile Dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => {
              setIsOpen(!isOpen);
              setIsNotifOpen(false);
            }}
            aria-expanded={isOpen}
            className="flex items-center gap-3 cursor-pointer border-l border-gray-200 pl-5 text-left group"
          >
            <div className="w-10 h-10 rounded-full bg-[#0B2A4D] text-white flex items-center justify-center text-sm font-semibold">
              {initials}
            </div>
            <div className="hidden sm:block">
              <p className="text-sm font-semibold text-gray-900 leading-tight group-hover:text-[#0B2A4D] transition-colors">{userName}</p>
              <p className="text-xs text-gray-500">Customer</p>
            </div>
            <ChevronDown size={16} className={`text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
          </button>

          {/* Account menu */}
          {isOpen && (
            <div className="absolute right-0 mt-3 w-52 bg-white rounded-xl shadow-xl border border-gray-200 py-1.5 z-50">
              <div className="px-4 py-2 text-xs font-medium text-gray-400">Account</div>
              <button
                onClick={() => { setIsOpen(false); navigate('/customer/dashboard/profile'); }}
                className="flex items-center gap-3 w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                <User size={16} className="text-gray-400" /> My Profile
              </button>
              <button
                onClick={() => { setIsOpen(false); navigate('/customer/dashboard/settings'); }}
                className="flex items-center gap-3 w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                <Settings size={16} className="text-gray-400" /> Settings
              </button>
              <button
                onClick={() => { setIsOpen(false); navigate('/customer/dashboard/security'); }}
                className="flex items-center gap-3 w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                <Shield size={16} className="text-gray-400" /> Security
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default CustomerDashboardHeader;