import React, { useState } from 'react';
import axios from 'axios';
import { Eye, EyeOff } from 'lucide-react';
import { notify } from '../../utils/notify';

const inputCls =
  'w-full px-4 py-3.5 bg-white text-[#20242A] rounded-xl outline-none transition-all duration-200 focus:ring-2 focus:ring-[#315B78] text-sm font-medium shadow-sm border border-transparent placeholder:text-gray-400';
const labelCls = 'block text-[11px] font-bold uppercase tracking-wider text-[#AEB8C1] mb-2';
const btnCls =
  'w-full bg-[#315B78] hover:bg-[#25475e] text-white py-3.5 rounded-xl font-bold text-base transition-all duration-200 shadow-lg cursor-pointer mt-3 disabled:opacity-60 disabled:cursor-not-allowed';

const API = 'http://localhost:5191/api/Auth';

const ForgotPasswordPanel = ({ onBack }) => {
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);

  const sendOtp = async (e) => {
    e.preventDefault();
    if (!email.includes('@')) return notify('Please enter a valid email address.');
    setBusy(true);
    try {
      const res = await axios.post(`${API}/forgot-password`, { Email: email });
      notify(res.data?.message || 'Verification code sent.');
      setStep(2);
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to send verification code.');
    } finally {
      setBusy(false);
    }
  };

  const resetPassword = async (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(otp)) return notify('Please enter the 6-digit code.');
    if (password.length < 8) return notify('Password must be at least 8 characters.');
    if (password !== confirm) return notify('Passwords do not match.');
    setBusy(true);
    try {
      const res = await axios.post(`${API}/reset-password`, { Email: email, Otp: otp, NewPassword: password });
      notify(res.data?.message || 'Password reset successful.');
      onBack();
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to reset password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="mb-6 text-center">
        <h2 className="text-xl font-bold text-white">Reset your password</h2>
        <p className="mt-2 text-[#AEB8C1] text-sm">
          {step === 1 ? "Enter your account email and we'll send a 6-digit code." : `Enter the code sent to ${email} and choose a new password.`}
        </p>
      </div>

      {step === 1 ? (
        <form className="space-y-4" onSubmit={sendOtp}>
          <div>
            <label className={labelCls}>Email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} placeholder="Enter your email" required />
          </div>
          <button type="submit" disabled={busy} className={btnCls}>{busy ? 'Sending…' : 'Send OTP'}</button>
        </form>
      ) : (
        <form className="space-y-4" onSubmit={resetPassword}>
          <div>
            <label className={labelCls}>6-digit code</label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
              className={`${inputCls} tracking-[0.4em] text-center`}
              placeholder="······"
              required
            />
          </div>
          <div>
            <label className={labelCls}>New password</label>
            <div className="relative">
              <input type={showPw ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} className={`${inputCls} pr-12`} placeholder="At least 8 characters" required />
              <button type="button" onClick={() => setShowPw(!showPw)} aria-label={showPw ? 'Hide password' : 'Show password'} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 cursor-pointer">
                {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
          <div>
            <label className={labelCls}>Confirm password</label>
            <input type={showPw ? 'text' : 'password'} value={confirm} onChange={(e) => setConfirm(e.target.value)} className={inputCls} placeholder="Re-enter password" required />
          </div>
          <button type="submit" disabled={busy} className={btnCls}>{busy ? 'Resetting…' : 'Reset Password'}</button>
          <button type="button" onClick={() => setStep(1)} className="w-full text-xs text-[#AEB8C1] hover:text-white font-medium cursor-pointer">
            Use a different email
          </button>
        </form>
      )}

      <button type="button" onClick={onBack} className="mt-6 w-full text-center text-sm text-white hover:text-[#AEB8C1] font-medium transition-colors cursor-pointer">
        &larr; Back to Sign in
      </button>
    </div>
  );
};

export default ForgotPasswordPanel;
