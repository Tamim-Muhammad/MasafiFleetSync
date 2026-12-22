import React, { useState } from 'react';
import { Eye, EyeOff, X } from 'lucide-react';
import axios from 'axios';
import { Link, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import signupHero from '../../assets/images/Signup-hero.jpeg';
import logo from '../../assets/logo/logo-customer.png';
import { notify } from '../../utils/notify';

const CustomerSignup = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    fullName: '',
    phone: '',
    email: '',
    password: '',
    confirmPassword: '',
    otp: '',
    countryCode: '+971',
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const validate = () => {
    const tempErrors = {};
    if (!formData.fullName.trim()) tempErrors.fullName = 'Full name is required';
    const phoneOnly = formData.phone.replace(/[^0-9]/g, '');
    if (phoneOnly.length < 7 || phoneOnly.length > 15) {
      tempErrors.phone = 'Phone must be 7-15 digits';
    }
    if (!formData.email || !formData.email.includes('@')) {
      tempErrors.email = 'Valid email is required';
    }
    if (formData.password.length < 8) {
      tempErrors.password = 'Password must be at least 8 characters';
    }
    if (formData.password !== formData.confirmPassword) {
      tempErrors.confirmPassword = 'Passwords do not match';
    }

    setErrors(tempErrors);
    return Object.keys(tempErrors).length === 0;
  };

  const handleSendOtp = async () => {
    if (!formData.email || !formData.email.includes('@')) {
      return setErrors({ email: 'Enter a valid email first' });
    }
    setErrors({});
    try {
      const response = await axios.post('http://localhost:5191/api/Auth/send-otp', {
        Email: formData.email,
      });
      notify(response.data.message || `Verification code sent to ${formData.email}`);
    } catch (error) {
      notify(error.response?.data?.message || 'Failed to send verification code.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setIsLoading(true);
    setErrors({});

    try {
      const response = await axios.post('http://localhost:5191/api/Auth/register', {
        FullName: formData.fullName,
        Email: formData.email,
        PhoneNumber: formData.countryCode + formData.phone,
        Password: formData.password,
        VerificationCode: formData.otp,
      });

      notify(response.data.message || 'Registration successful!');
      setTimeout(() => {
        navigate('/login');
      }, 1500);
    } catch (error) {
      setIsLoading(false);
      const errorData = error.response?.data;
      if (errorData && typeof errorData === 'object' && !errorData.message) {
        const fieldErrors = {};
        Object.keys(errorData).forEach((key) => {
          const fieldName = key.toLowerCase().includes('phone')
            ? 'phone'
            : key.charAt(0).toLowerCase() + key.slice(1);
          fieldErrors[fieldName] = errorData[key][0];
        });
        setErrors(fieldErrors);
      } else {
        notify(errorData?.message || 'Registration failed. Please check your details.');
      }
    }
  };

  // ---------------------------------------------------------------------------
  // UI helpers (presentation only)
  // ---------------------------------------------------------------------------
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

  // Error border now actually shows: the original combined `border-transparent`
  // and `border-red-500`, so the red border could be overridden.
  const inputCls = (hasError, extra = '') =>
    `w-full px-4 py-2.5 bg-white text-[#20242A] rounded-xl outline-none transition-all duration-200 focus:ring-2 focus:ring-[#315B78] text-sm font-medium shadow-sm border placeholder:text-gray-400 ${
      hasError ? 'border-red-500' : 'border-transparent'
    } ${extra}`;

  const labelCls = 'block text-[11px] font-bold uppercase tracking-wider text-[#AEB8C1] mb-1';
  const errorCls = 'text-red-400 text-xs mt-1 font-medium';

  return (
    // Split layout matching the Login screen: image panel left, solid form panel right.
    <div className="min-h-screen w-full grid lg:grid-cols-[1.3fr_1fr] lg:items-start font-sans bg-[#121c24]">
      {/* LEFT: Photo panel (hidden on mobile). Sticky and one screen tall. */}
      <aside className="relative hidden lg:block overflow-hidden lg:sticky lg:top-0 lg:h-screen">
        <motion.img
          src={signupHero}
          alt=""
          aria-hidden="true"
          initial={reduceMotion ? false : { scale: 1.03 }}
          animate={{ scale: 1 }}
          transition={{ duration: 1.2, ease }}
          // Keeps both men in frame. Fine-tune the first value (75%-95%) if needed.
          className="absolute inset-0 w-full h-full object-cover object-[85%_center]"
        />

        {/* Same treatment as the Login screen: light navy tint + strong bottom fade.
            The fade is a bit stronger here because the white kandura is brighter than
            the shaded truck on Login. It only darkens the lower half, so faces stay clear. */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(0deg, rgba(14,23,30,0.95) 0%, rgba(14,23,30,0.78) 28%, rgba(14,23,30,0.35) 50%, rgba(14,23,30,0) 66%), linear-gradient(rgba(18,28,36,0.18), rgba(18,28,36,0.18))',
          }}
          aria-hidden="true"
        />

        {/* Headline bottom-left: same position, size and structure as Login */}
        <motion.div
          className="relative flex h-full flex-col justify-end p-12 xl:p-16"
          initial="hidden"
          animate="visible"
          variants={stagger}
        >
          <motion.h2
            variants={fadeUp}
            className="text-4xl xl:text-5xl font-bold tracking-tight leading-[1.1] text-white [text-shadow:0_2px_12px_rgba(0,0,0,0.35)]"
          >
            One account for <br />
            <span className="text-[#CBD5E1] font-semibold">water and fleet.</span>
          </motion.h2>

          <motion.div
            variants={fadeUp}
            className="mt-7 pt-5 border-t border-white/25 flex items-center gap-5 text-xs font-semibold uppercase tracking-wider text-gray-200"
          >
            <span>Upfront Pricing</span>
            <span className="text-white/40" aria-hidden="true">&bull;</span>
            <span>Live GPS Tracking</span>
            <span className="text-white/40" aria-hidden="true">&bull;</span>
            <span>Digital Contracts</span>
          </motion.div>

          <motion.p variants={fadeUp} className="mt-10 text-xs text-gray-400 font-medium">
            &copy; {year} Al-Waqar Transport L.L.C. All rights reserved.
          </motion.p>
        </motion.div>
      </aside>

      {/* RIGHT: Form panel */}
      <main className="flex min-h-screen flex-col items-center justify-center px-6 py-8 sm:px-10 text-white">
        <motion.div
          className="w-full max-w-md"
          initial={reduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
        >
          <div className="flex flex-col items-center mb-6 text-center">
            <Link to="/" aria-label="Go to Al-Waqar Transport home">
              <img src={logo} alt="Al-Waqar Logo" className="h-12 w-auto mb-4 object-contain" />
            </Link>
            <h1 className="text-2xl font-bold tracking-tight text-white">Create your account</h1>
            <p className="mt-1.5 text-[#AEB8C1] text-sm">For water delivery and fleet leasing</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label htmlFor="signup-fullname" className={labelCls}>
                Full Name
              </label>
              <input
                id="signup-fullname"
                type="text"
                value={formData.fullName}
                className={inputCls(errors.fullName)}
                placeholder="Enter your full name"
                autoComplete="name"
                required
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
              />
              {errors.fullName && <p className={errorCls}>{errors.fullName}</p>}
            </div>

            <div>
              <label htmlFor="signup-phone" className={labelCls}>
                Phone Number
              </label>
              <div className="flex gap-2">
                <select
                  aria-label="Country code"
                  className="px-3 py-2.5 bg-white text-[#20242A] rounded-xl font-medium outline-none cursor-pointer text-sm shadow-sm border border-transparent focus:ring-2 focus:ring-[#315B78]"
                  onChange={(e) => setFormData({ ...formData, countryCode: e.target.value })}
                  value={formData.countryCode}
                >
                  <option value="+971">UAE +971</option>
                  <option value="+92">PAK +92</option>
                </select>
                <input
                  id="signup-phone"
                  type="tel"
                  value={formData.phone}
                  className={inputCls(errors.phone, 'flex-1 w-auto min-w-0')}
                  placeholder="50 123 4567"
                  autoComplete="tel-national"
                  required
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                />
              </div>
              {errors.phone && <p className={errorCls}>{errors.phone}</p>}
            </div>

            <div>
              <label htmlFor="signup-email" className={labelCls}>
                Email Address
              </label>
              <div className="flex gap-2">
                <input
                  id="signup-email"
                  type="email"
                  value={formData.email}
                  className={inputCls(errors.email, 'flex-1 w-auto min-w-0')}
                  placeholder="name@company.com"
                  autoComplete="email"
                  required
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                />
                <button
                  type="button"
                  onClick={handleSendOtp}
                  className="px-4 py-2.5 bg-[#315B78] text-white rounded-xl text-sm font-semibold hover:bg-[#25475e] transition shadow-md cursor-pointer shrink-0"
                >
                  Send Code
                </button>
              </div>
              {errors.email && <p className={errorCls}>{errors.email}</p>}
            </div>

            <div>
              <label htmlFor="signup-otp" className={labelCls}>
                Verification Code
              </label>
              <input
                id="signup-otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength="6"
                value={formData.otp}
                placeholder="6-digit code sent to your email"
                className={inputCls(errors.verificationCode || errors.otp, 'tracking-wide')}
                required
                onChange={(e) => setFormData({ ...formData, otp: e.target.value })}
              />
              {(errors.verificationCode || errors.otp) && (
                <p className={errorCls}>{errors.verificationCode || errors.otp}</p>
              )}
            </div>

            <div>
              <label htmlFor="signup-password" className={labelCls}>
                Password
              </label>
              <div className="relative">
                <input
                  id="signup-password"
                  type={showPassword ? 'text' : 'password'}
                  value={formData.password}
                  placeholder="Create a password"
                  autoComplete="new-password"
                  className={inputCls(
                    errors.password,
                    'pr-11 [&::-ms-reveal]:hidden [&::-ms-clear]:hidden'
                  )}
                  required
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {errors.password ? (
                <p className={errorCls}>{errors.password}</p>
              ) : (
                <p className="text-[#AEB8C1] text-xs mt-1">At least 8 characters</p>
              )}
            </div>

            <div>
              <label htmlFor="signup-confirm-password" className={labelCls}>
                Confirm Password
              </label>
              <div className="relative">
                <input
                  id="signup-confirm-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={formData.confirmPassword}
                  placeholder="Re-enter your password"
                  autoComplete="new-password"
                  className={inputCls(
                    errors.confirmPassword,
                    'pr-11 [&::-ms-reveal]:hidden [&::-ms-clear]:hidden'
                  )}
                  required
                  onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 transition-colors cursor-pointer"
                >
                  {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {errors.confirmPassword && <p className={errorCls}>{errors.confirmPassword}</p>}
            </div>

            {/* Terms & Conditions checkbox */}
            <div className="flex items-start text-sm text-[#AEB8C1] pt-1">
              <input
                id="terms-checkbox"
                type="checkbox"
                checked={agreedToTerms}
                onChange={(e) => setAgreedToTerms(e.target.checked)}
                required
                className="mt-0.5 mr-2.5 h-4 w-4 shrink-0 accent-[#315B78] rounded cursor-pointer"
              />
              <label htmlFor="terms-checkbox" className="cursor-pointer select-none leading-snug">
                I agree to the{' '}
                <button
                  type="button"
                  onClick={() => setShowTermsModal(true)}
                  className="text-white font-semibold underline underline-offset-2 hover:text-[#CBD5E1] transition-colors cursor-pointer"
                >
                  Terms and Conditions
                </button>
                .
              </label>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-[#315B78] hover:bg-[#25475e] text-white py-3 rounded-xl font-bold text-base transition-all duration-200 shadow-lg cursor-pointer mt-1 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? 'Creating account...' : 'Create Account'}
            </button>
          </form>

          {/* Link to Login */}
          <div className="mt-5 pt-4 border-t border-white/10 text-center text-sm">
            <p className="text-[#AEB8C1]">
              Already have an account?
              <Link to="/login" className="text-white font-semibold hover:underline ml-1.5">
                Sign In
              </Link>
            </p>
          </div>

          {/* Copyright on mobile (the image panel is hidden there) */}
          <p className="lg:hidden mt-8 text-center text-xs text-gray-400 font-medium">
            &copy; {year} Al-Waqar Transport L.L.C. All rights reserved.
          </p>
        </motion.div>
      </main>

      {/* Terms & Conditions Modal */}
      {showTermsModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="terms-modal-title"
          onClick={() => setShowTermsModal(false)}
        >
          <div
            className="w-full max-w-lg bg-[#121c24] text-white border border-white/15 rounded-2xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
              <h3 id="terms-modal-title" className="text-base font-bold text-white">
                Terms &amp; Conditions
              </h3>
              <button
                type="button"
                onClick={() => setShowTermsModal(false)}
                aria-label="Close Terms and Conditions"
                className="text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="px-6 py-5 max-h-[60vh] overflow-y-auto space-y-4 text-sm text-slate-300 leading-relaxed">
              <div>
                <h4 className="font-bold text-white mb-1">1. Water delivery and site access</h4>
                <p>
                  Provide an accurate delivery location and safe access for heavy vehicles within our Masafi and Fujairah service area. The price is calculated from distance and tanker size and shown before you confirm.
                </p>
              </div>

              <div>
                <h4 className="font-bold text-white mb-1">2. Equipment rental</h4>
                <p>
                  Rentals are governed by the digital rental contract issued on approval, including the rental period, rates, and any refundable security deposit. Vehicles must be used lawfully and returned in the inspected condition.
                </p>
              </div>

              <div>
                <h4 className="font-bold text-white mb-1">3. Payment and cancellations</h4>
                <p>
                  Water deliveries are paid in cash on delivery, and you receive a digital delivery slip. You can cancel free of charge before a driver accepts the order; after that, cancellations go through customer support.
                </p>
              </div>

              <div>
                <h4 className="font-bold text-white mb-1">4. Account security and your data</h4>
                <p>
                  Keep your login details confidential. Delivery locations and live GPS tracking are used to provide the service, for billing records, and for safety, and are stored securely.
                </p>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-white/10 bg-[#0e171e] flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowTermsModal(false)}
                className="px-4 py-2 text-sm font-semibold text-slate-300 hover:text-white transition-colors cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setAgreedToTerms(true);
                  setShowTermsModal(false);
                }}
                className="px-4 py-2 bg-[#315B78] hover:bg-[#25475e] text-white text-sm font-bold rounded-lg transition-colors cursor-pointer"
              >
                Accept &amp; Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CustomerSignup;