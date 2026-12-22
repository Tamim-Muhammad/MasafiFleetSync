import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, AlertCircle, Clock } from 'lucide-react';
import axios from 'axios';
import { motion, useReducedMotion } from 'framer-motion';
import logo from '../../assets/logo/logo-customer.png';
import ForgotPasswordPanel from './ForgotPasswordPanel';
import loginHero from '../../assets/images/login-hero.jpeg';

// Turns a failed login into a user-friendly message (presentation only).
// Real messages from the backend (e.g. "pending admin approval") are shown as-is;
// anything technical (exceptions, stack traces, debug text, server errors) is replaced.
const friendlyLoginError = (error) => {
  if (!error?.response) {
    return { tone: 'error', title: "Couldn't connect", text: "We couldn't reach the server. Please check your connection and try again." };
  }
  const status = error.response.status;
  const raw = error.response?.data?.message;
  const msg = typeof raw === 'string' ? raw.trim() : '';
  const looksTechnical =
    !msg ||
    msg.length > 180 ||
    /exception|stack|trace|debug|sql|null reference|object reference|inner|at\s+[A-Za-z_.]+\(|[{}<>]/i.test(msg);

  if (!looksTechnical && /pending|approval|not (yet )?approved|verification|under review/i.test(msg)) {
    return { tone: 'info', title: 'Account pending approval', text: msg };
  }
  if (!looksTechnical) {
    return { tone: 'error', title: "Couldn't sign you in", text: msg };
  }
  if (status === 400 || status === 401) {
    return { tone: 'error', title: "Couldn't sign you in", text: 'The email/phone or password is incorrect.' };
  }
  if (status === 403) {
    return { tone: 'error', title: 'Access not available', text: "Your account can't sign in right now. Please contact support." };
  }
  if (status >= 500) {
    return { tone: 'error', title: 'Something went wrong', text: 'Please try again in a moment.' };
  }
  return { tone: 'error', title: "Couldn't sign you in", text: 'Login failed. Please check your credentials.' };
};

const LoginPortal = () => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();
  const [showForgot, setShowForgot] = useState(false);
  const [loginNotice, setLoginNotice] = useState(null); // in-page message instead of alert()
  const [isSigningIn, setIsSigningIn] = useState(false); // button loading state

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginNotice(null);
    setIsSigningIn(true);

    try {
      const response = await axios.post('http://localhost:5191/api/Auth/login', {
        Email: identifier,
        Password: password
      });

      sessionStorage.clear();
      sessionStorage.setItem('token', response.data.token);
      sessionStorage.setItem('role', response.data.role);

      if (response.data.user) {
        sessionStorage.setItem('user', JSON.stringify(response.data.user));
      }

      const role = (response.data.role || '').toLowerCase();

      if (
        role.includes('admin') ||
        role.includes('operator') ||
        role.includes('manager')
      ) {
        navigate('/admin/dashboard');
      } else if (role.includes('driver')) {
        navigate('/driver/dashboard');
      } else {
        navigate('/customer/dashboard');
      }
    } catch (error) {
      setLoginNotice(friendlyLoginError(error));
      setIsSigningIn(false);
    }
  };

  const year = new Date().getFullYear();

  // Subtle one-time entrance animations (skipped when the OS "reduce motion" setting is on)
  const reduceMotion = useReducedMotion();
  const ease = [0.22, 1, 0.36, 1];
  const fadeUp = reduceMotion
    ? { hidden: { opacity: 1 }, visible: { opacity: 1 } }
    : { hidden: { opacity: 0, y: 12 }, visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease } } };
  const stagger = {
    hidden: {},
    visible: { transition: { staggerChildren: reduceMotion ? 0 : 0.1, delayChildren: reduceMotion ? 0 : 0.15 } },
  };

  return (
    // Split layout: image panel on the left, solid form panel on the right (no overlap),
    // so the driver and truck in the photo are never hidden behind the form.
    <div className="min-h-screen w-full grid lg:grid-cols-[1.3fr_1fr] font-sans bg-[#121c24]">
      {/* LEFT: Image panel (hidden on mobile, where the form takes the full screen) */}
      <aside className="relative hidden lg:block overflow-hidden">
        <motion.img
          src={loginHero}
          alt=""
          aria-hidden="true"
          initial={reduceMotion ? false : { scale: 1.03 }}
          animate={{ scale: 1 }}
          transition={{ duration: 1.2, ease }}
          // Adjust the first value (60%–75%) to move the driver left/right in the frame
          className="absolute inset-0 w-full h-full object-cover object-[68%_center]"
        />

        {/* Bottom fade for the headline + soft right-edge fade into the form panel */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(0deg, rgba(14,23,30,0.90) 0%, rgba(14,23,30,0.45) 38%, rgba(14,23,30,0) 65%), linear-gradient(90deg, rgba(18,28,36,0) 78%, rgba(18,28,36,0.85) 100%)',
          }}
          aria-hidden="true"
        />

        {/* Headline sits bottom-left so the driver and truck stay visible above it */}
        <motion.div
          className="relative flex h-full flex-col justify-end p-12 xl:p-16"
          initial="hidden"
          animate="visible"
          variants={stagger}
        >
          <motion.h2
            variants={fadeUp}
            className="text-4xl xl:text-5xl font-bold tracking-tight leading-[1.1] text-white"
          >
            Built for reliable <br />
            <span className="text-[#CBD5E1] font-semibold">fleet dispatch.</span>
          </motion.h2>

          <motion.div
            variants={fadeUp}
            className="mt-7 pt-5 border-t border-white/25 flex items-center gap-5 text-xs font-semibold uppercase tracking-wider text-gray-200"
          >
            <span>Bulk Water Supply</span>
            <span className="text-white/40" aria-hidden="true">&bull;</span>
            <span>Fleet Leasing</span>
            <span className="text-white/40" aria-hidden="true">&bull;</span>
            <span>24/7 Dispatch</span>
          </motion.div>

          <motion.p variants={fadeUp} className="mt-10 text-xs text-gray-400 font-medium">
            &copy; {year} Al-Waqar Transport L.L.C. All rights reserved.
          </motion.p>
        </motion.div>
      </aside>

      {/* RIGHT: Form panel */}
      <main className="flex min-h-screen flex-col items-center justify-center px-6 py-12 sm:px-10 text-white">
        <motion.div
          className="w-full max-w-md"
          initial={reduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
        >
          <div className="flex flex-col items-center mb-9 text-center">
            <Link to="/" aria-label="Go to Al-Waqar Transport home">
              <img
                src={logo}
                alt="Al-Waqar Logo"
                className="h-16 w-auto mb-6 object-contain"
              />
            </Link>
            <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-white">Welcome back</h1>
            <p className="mt-2 text-[#AEB8C1] text-sm">Sign in to your account</p>
          </div>

          {showForgot ? (
            <ForgotPasswordPanel onBack={() => setShowForgot(false)} />
          ) : (<>
          {loginNotice && (
            <div
              role="alert"
              aria-live="polite"
              className={`mb-5 flex items-start gap-3 rounded-xl border px-4 py-3.5 text-sm ${
                loginNotice.tone === 'info'
                  ? 'border-amber-400/30 bg-amber-400/10 text-amber-100'
                  : 'border-red-400/30 bg-red-500/10 text-red-100'
              }`}
            >
              {loginNotice.tone === 'info' ? (
                <Clock size={18} className="mt-0.5 shrink-0 text-amber-300" />
              ) : (
                <AlertCircle size={18} className="mt-0.5 shrink-0 text-red-300" />
              )}
              <div>
                <p className="font-semibold text-white">{loginNotice.title}</p>
                <p className="mt-0.5 leading-relaxed">{loginNotice.text}</p>
              </div>
            </div>
          )}

          <form className="space-y-4.5" onSubmit={handleLogin}>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#AEB8C1] mb-2">
                Email or Phone
              </label>
              <input
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="w-full px-4 py-3.5 bg-white text-[#20242A] rounded-xl outline-none transition-all duration-200 focus:ring-2 focus:ring-[#315B78] text-sm font-medium shadow-sm border border-transparent placeholder:text-gray-400"
                placeholder="Enter email or phone"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#AEB8C1] mb-2">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  autoComplete="new-password"
                  data-lpignore="true"
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-3.5 pr-12 bg-white text-[#20242A] rounded-xl outline-none transition-all duration-200 focus:ring-2 focus:ring-[#315B78] text-sm font-medium shadow-sm border border-transparent placeholder:text-gray-400 [&::-ms-reveal]:hidden [&::-ms-clear]:hidden"
                  placeholder="Enter password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs sm:text-sm pt-1">
              <label className="flex items-center text-[#AEB8C1] cursor-pointer select-none font-medium">
                <input type="checkbox" className="mr-2.5 h-4 w-4 accent-[#315B78] rounded cursor-pointer" />
                Remember me
              </label>
              <button type="button" onClick={() => setShowForgot(true)} className="text-white hover:text-[#AEB8C1] font-medium transition-colors cursor-pointer">
                Forgot Password?
              </button>
            </div>

            <button
              type="submit"
              disabled={isSigningIn}
              className="w-full bg-[#315B78] hover:bg-[#25475e] text-white py-3.5 rounded-xl font-bold text-base transition-all duration-200 shadow-lg cursor-pointer mt-3 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isSigningIn ? 'Signing in…' : 'Sign In'}
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-white/10 text-center text-xs sm:text-sm space-y-2">
            <p className="text-[#AEB8C1] font-medium">Don&apos;t have an account?</p>
            <div className="flex items-center justify-center gap-3 font-semibold">
              <Link to="/register-driver" className="text-white hover:text-[#AEB8C1] transition-colors">
                Register as Driver
              </Link>
              <span className="text-gray-500">|</span>
              <Link to="/signup" className="text-white hover:text-[#AEB8C1] transition-colors">
                Sign up as Customer
              </Link>
            </div>
          </div>
          </>)}

          {/* Copyright on mobile (the image panel with its copyright is hidden there) */}
          <p className="lg:hidden mt-10 text-center text-xs text-gray-400 font-medium">
            &copy; {year} Al-Waqar Transport L.L.C. All rights reserved.
          </p>
        </motion.div>
      </main>
    </div>
  );
};

export default LoginPortal;