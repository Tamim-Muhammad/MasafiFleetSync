import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import logo from '../../assets/logo/logo.png';

/* Brand tokens: see LandingPage.jsx. Primary #2D4552, hover #1A2831. */

const WRAP = 'mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-16';

// The navbar's Contact panel is the ONE place on the site that lists contact details.
const PHONE_DISPLAY = '+971 50 882 1944';
const PHONE_HREF = 'tel:+971508821944';
const WHATSAPP_HREF = 'https://wa.me/971508821944';
const EMAIL = 'support@alwaqartransport.ae';

const FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D4552] focus-visible:ring-offset-2';

const PATHS = {
  droplet: 'M12 3.5C12 3.5 5.5 10 5.5 14.25a6.5 6.5 0 0013 0C18.5 10 12 3.5 12 3.5z',
  calendar: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z',
  bolt: 'M13 10V3L4 14h7v7l9-11h-7z',
  shield:
    'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z',
  pin: [
    'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z',
    'M15 11a3 3 0 11-6 0 3 3 0 016 0z',
  ],
  chart:
    'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z',
  calculator:
    'M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z',
  cash: 'M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z',
  lock: 'M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z',
  stack:
    'M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10',
  phone:
    'M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z',
  chat: 'M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z',
  mail: 'M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z',
  chevron: 'M19 9l-7 7-7-7',
  menu: 'M4 6h16M4 12h16M4 18h16',
  close: 'M6 18L18 6M6 6l12 12',
};

const Icon = ({ name, className = 'w-5 h-5', strokeWidth = 1.9 }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    {[].concat(PATHS[name]).map((d, i) => (
      <path key={i} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d={d} />
    ))}
  </svg>
);

/* --------------------------------- Content -------------------------------- */
// Cards with `to` / `href` are clickable. Cards without them are plain info
// (no hover state, so nothing pretends to be a link).

const menus = {
  services: {
    label: 'Our services',
    gridCols: 'md:grid-cols-2 xl:grid-cols-4',
    cards: [
      {
        icon: 'droplet',
        title: 'Water Tanker Delivery',
        desc: 'Scheduled or on-demand tankers (1,000–5,000 gal) for sites, camps, and facilities, tracked live by GPS.',
        cta: 'Order water',
        to: '/login',
      },
      {
        icon: 'calendar',
        title: 'Equipment Rental',
        desc: 'Excavators, dump trucks, and dedicated tankers by the day, week, or month, with a digital lease agreement.',
        cta: 'Browse equipment',
        to: '/login',
      },
      {
        icon: 'bolt',
        title: 'Roadside Recovery',
        desc: '24/7 heavy-duty breakdown recovery across Masafi and Fujairah. Drivers can send an SOS with their exact location.',
        cta: 'Call recovery',
        href: PHONE_HREF,
      },
      {
        icon: 'shield',
        title: 'For Drivers & Fleet Owners',
        desc: 'Register your vehicles, upload your license and Mulkiya, and start receiving verified jobs.',
        cta: 'Register as driver',
        to: '/register-driver',
      },
    ],
  },

  about: {
    label: 'About Al-Waqar Transport L.L.C.',
    gridCols: 'md:grid-cols-3',
    cards: [
      {
        icon: 'pin',
        title: 'Who we are',
        desc: 'A Masafi-based transport company supplying bulk water and heavy equipment to contractors, camps, and municipal sites across Fujairah.',
      },
      {
        icon: 'chart',
        title: "What we're building",
        desc: 'One platform to order, track, and pay, replacing phone-only scheduling and paper logs.',
      },
      {
        icon: 'shield',
        title: 'How we work',
        desc: 'Every truck and driver is license- and Mulkiya-checked, every trip is GPS-tracked, and every price is shown upfront.',
      },
    ],
  },

  faq: {
    label: 'Frequently asked questions',
    gridCols: 'md:grid-cols-2 xl:grid-cols-3',
    cards: [
      {
        icon: 'calculator',
        title: 'How is the price calculated?',
        desc: 'From the distance to your site and the tanker size. You see the full price before you confirm.',
      },
      {
        icon: 'cash',
        title: 'How do I pay?',
        desc: 'Cash on delivery or online. Either way, you receive a digital delivery slip as proof.',
      },
      {
        icon: 'shield',
        title: 'Are drivers and trucks licensed?',
        desc: 'Yes. Licenses and Mulkiya are checked automatically, and anyone with an expired document is blocked from new jobs.',
      },
      {
        icon: 'bolt',
        title: 'What if a truck breaks down?',
        desc: 'The driver presses SOS in the app to share their exact location, and our recovery team is dispatched 24/7.',
      },
      {
        icon: 'lock',
        title: 'Are uploaded documents secure?',
        desc: 'Yes. Licenses, Mulkiya, and insurance documents are stored with AES-256 encryption.',
      },
      {
        icon: 'stack',
        title: 'Can I register multiple vehicles?',
        desc: 'Yes. Fleet owners can add several vehicles to one account once each registration is verified.',
      },
    ],
  },

  contact: {
    label: 'Contact us',
    gridCols: 'md:grid-cols-2 xl:grid-cols-4',
    cards: [
      {
        icon: 'phone',
        title: 'Call us',
        desc: `${PHONE_DISPLAY} for orders, accounts, and support.`,
        cta: 'Call now',
        href: PHONE_HREF,
      },
      {
        icon: 'chat',
        title: 'WhatsApp',
        desc: 'Message us for quick quotes and order updates.',
        cta: 'Open WhatsApp',
        href: WHATSAPP_HREF,
        external: true,
      },
      {
        icon: 'mail',
        title: 'Email',
        desc: `${EMAIL} for documents, leasing, and formal requests.`,
        cta: 'Send email',
        href: `mailto:${EMAIL}`,
      },
      {
        icon: 'pin',
        title: 'Location',
        desc: 'Al-Waqar Transport L.L.C., Masafi / Fujairah Region, United Arab Emirates.',
      },
    ],
  },
};

const navTriggers = [
  { key: 'services', label: 'Services' },
  { key: 'about', label: 'About' },
  { key: 'faq', label: 'FAQ' },
  { key: 'contact', label: 'Contact' },
];

/* ------------------------------- Components ------------------------------- */

const PanelCard = ({ card, onNavigate }) => {
  const body = (
    <>
      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#E6EEF4] text-[#2D4552]">
        <Icon name={card.icon} className="h-5 w-5" />
      </span>
      <h3 className="mt-4 text-[15px] font-semibold text-[#0E171E]">{card.title}</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{card.desc}</p>
      {card.cta && (
        <span className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-semibold text-[#2D4552] transition-[gap] group-hover:gap-2">
          {card.cta}
          <span aria-hidden="true">&rarr;</span>
        </span>
      )}
    </>
  );

  const base = 'flex h-full flex-col rounded-xl border border-slate-200 bg-white p-5';
  const linkCls = `${base} group transition-[border-color,box-shadow] hover:border-[#2D4552] hover:shadow-md ${FOCUS}`;

  if (card.to) {
    return (
      <Link to={card.to} onClick={onNavigate} className={linkCls}>
        {body}
      </Link>
    );
  }
  if (card.href) {
    return (
      <a
        href={card.href}
        onClick={onNavigate}
        className={linkCls}
        {...(card.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      >
        {body}
      </a>
    );
  }
  return <div className={base}>{body}</div>;
};

const Navbar = () => {
  const [activeMenu, setActiveMenu] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileSection, setMobileSection] = useState(null);
  const closeTimer = useRef(null);
  const location = useLocation();

  const cancelClose = () => clearTimeout(closeTimer.current);
  const openMenu = (key) => {
    cancelClose();
    setActiveMenu(key);
  };
  // Short delay stops the panel flickering shut when the cursor crosses a gap
  const scheduleClose = () => {
    cancelClose();
    closeTimer.current = setTimeout(() => setActiveMenu(null), 150);
  };
  const closeAll = () => {
    cancelClose();
    setActiveMenu(null);
    setMobileOpen(false);
    setMobileSection(null);
  };

  // Close everything on route change
  useEffect(() => {
    setActiveMenu(null);
    setMobileOpen(false);
  }, [location.pathname]);

  // Escape closes menus
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setActiveMenu(null);
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Lock page scroll behind the mobile menu
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileOpen]);

  useEffect(() => () => clearTimeout(closeTimer.current), []);

  const currentDrawer = activeMenu ? menus[activeMenu] : null;

  return (
    <>
      {/* Dim the page while a desktop panel is open */}
      <AnimatePresence>
        {currentDrawer && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setActiveMenu(null)}
            className="fixed inset-0 top-20 z-40 hidden bg-[#0E171E]/40 backdrop-blur-[2px] lg:block"
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      <header
        className="fixed left-0 top-0 z-50 w-full border-b border-slate-200/90 bg-white/95 backdrop-blur-md"
        onMouseEnter={cancelClose}
        onMouseLeave={scheduleClose}
      >
        <nav aria-label="Main" className={`${WRAP} flex h-20 items-center justify-between gap-6`}>
          <Link to="/" onClick={closeAll} className={`flex shrink-0 items-center rounded ${FOCUS}`}>
            <img src={logo} alt="Al-Waqar Transport home" className="h-11 w-auto" />
          </Link>

          {/* Desktop links */}
          <ul className="hidden items-center gap-1 text-[15px] font-medium text-slate-700 lg:flex">
            {navTriggers.map((item) => {
              const isOpen = activeMenu === item.key;
              return (
                <li key={item.key} className="relative" onMouseEnter={() => openMenu(item.key)}>
                  <button
                    type="button"
                    onClick={() => (isOpen ? setActiveMenu(null) : openMenu(item.key))}
                    aria-expanded={isOpen}
                    aria-controls="nav-panel"
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-2 transition-colors ${
                      isOpen ? 'text-[#2D4552]' : 'hover:text-[#0E171E]'
                    } ${FOCUS}`}
                  >
                    {item.label}
                    <Icon
                      name="chevron"
                      strokeWidth={2}
                      className={`h-3.5 w-3.5 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#2D4552]' : 'text-slate-400'
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <motion.span
                      layoutId="nav-underline"
                      className="absolute -bottom-[19px] left-3 right-3 h-0.5 rounded-full bg-[#2D4552]"
                    />
                  )}
                </li>
              );
            })}
          </ul>

          {/* Actions: the header serves returning customers and drivers.
              Ordering lives in the hero and the service cards. */}
          <div className="flex items-center gap-2" onMouseEnter={() => setActiveMenu(null)}>
            <Link
              to="/register-driver"
              className={`hidden rounded-md px-3 py-2 text-[15px] font-medium text-slate-700 transition-colors hover:text-[#0E171E] lg:inline-flex ${FOCUS}`}
            >
              Register as Driver
            </Link>
            <Link
              to="/login"
              className={`ml-2 inline-flex items-center rounded-lg bg-[#2D4552] px-5 py-2.5 text-[15px] font-semibold text-white shadow-sm transition-colors hover:bg-[#1A2831] ${FOCUS}`}
            >
              Login
            </Link>

            {/* Mobile menu toggle */}
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-expanded={mobileOpen}
              aria-controls="mobile-menu"
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              className={`ml-1 inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 lg:hidden ${FOCUS}`}
            >
              <Icon name={mobileOpen ? 'close' : 'menu'} className="h-6 w-6" strokeWidth={2} />
            </button>
          </div>
        </nav>

        {/* Desktop mega panel */}
        <AnimatePresence>
          {currentDrawer && (
            <motion.div
              id="nav-panel"
              key={activeMenu}
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              className="hidden border-t border-slate-200 bg-[#F4F7FA] shadow-[0_24px_50px_rgba(14,23,30,0.18)] lg:block"
            >
              <div className={`${WRAP} py-8`}>
                <p className="mb-5 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                  {currentDrawer.label}
                </p>
                <div className={`grid gap-4 ${currentDrawer.gridCols}`}>
                  {currentDrawer.cards.map((card) => (
                    <PanelCard key={card.title} card={card} onNavigate={closeAll} />
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Mobile menu */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              id="mobile-menu"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="overflow-hidden border-t border-slate-200 bg-white lg:hidden"
            >
              <div className="max-h-[calc(100dvh-5rem)] overflow-y-auto px-6 pb-8 pt-2 sm:px-8">
                <ul className="divide-y divide-slate-100">
                  {navTriggers.map((item) => {
                    const open = mobileSection === item.key;
                    return (
                      <li key={item.key}>
                        <button
                          type="button"
                          onClick={() => setMobileSection(open ? null : item.key)}
                          aria-expanded={open}
                          className={`flex w-full cursor-pointer items-center justify-between py-4 text-base font-semibold text-[#0E171E] ${FOCUS}`}
                        >
                          {item.label}
                          <Icon
                            name="chevron"
                            strokeWidth={2}
                            className={`h-4 w-4 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}
                          />
                        </button>
                        {open && (
                          <div className="grid gap-3 pb-4">
                            {menus[item.key].cards.map((card) => (
                              <PanelCard key={card.title} card={card} onNavigate={closeAll} />
                            ))}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>

                <Link
                  to="/register-driver"
                  onClick={closeAll}
                  className={`mt-4 inline-flex w-full items-center justify-center rounded-lg border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 ${FOCUS}`}
                >
                  Register as Driver
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>
    </>
  );
};

export default Navbar;