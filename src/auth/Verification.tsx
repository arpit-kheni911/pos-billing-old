import type { FormEvent, KeyboardEvent, ChangeEvent } from 'react';
import { useState, useRef, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AuthCard } from '../components/AuthCard';
import { AuthAPI } from '../services/auth';

export function Verification() {
  const location = useLocation();
  const navigate = useNavigate();
  const email = location.state?.email || 'info@email.com';

  // const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [otp, setOtp] = useState(['', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState(59);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (!location.state?.email) {
      // If accessed directly without an email state, redirect back to forgot-password
      // Uncomment this line in production if strictly needed:
      // navigate('/forgot-password');
    }
  }, [location.state, navigate]);

  useEffect(() => {
    if (timeLeft > 0) {
      const timer = setTimeout(() => setTimeLeft(timeLeft - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [timeLeft]);

  const handleChange = (index: number, e: ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    if (isNaN(Number(value))) return;

    setApiError(null);
    const newOtp = [...otp];
    // Handle pasting multiple characters
    if (value.length > 1) {
      // const pasted = value.slice(0, 6).split('');
      const pasted = value.slice(0, 4).split('');
      for (let i = 0; i < pasted.length; i++) {
        // if (index + i < 6) newOtp[index + i] = pasted[i];
        if (index + i < 4) newOtp[index + i] = pasted[i];
      }
      setOtp(newOtp);
      // const nextIndex = Math.min(index + pasted.length, 5);
      const nextIndex = Math.min(index + pasted.length, 3);
      inputRefs.current[nextIndex]?.focus();
      return;
    }

    // Handle single character input
    newOtp[index] = value;
    setOtp(newOtp);

    // Auto-advance to next input
    // if (value && index < 5) {
    if (value && index < 3) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      // Auto-retreat to previous input on backspace
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleResend = async () => {
    setApiError(null);
    try {
      await AuthAPI.sendOtp(email);
      setTimeLeft(59);
    } catch (err: any) {
      setApiError(err.response?.data?.message || err.message || 'Failed to resend code');
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setApiError(null);
    setLoading(true);
    
    const otpStr = otp.join('');
    try {
      await AuthAPI.verifyOtp(email, otpStr);
      setLoading(false);
      navigate('/new-password', { state: { email } });
    } catch (err: any) {
      setLoading(false);
      setApiError(err.response?.data?.message || err.message || 'Invalid verification code');
    }
  };

  return (
    <AuthCard
      title="Verify your account"
      // subtitle={`Enter the 6-digit code sent to ${email}`}
      subtitle={`Enter the 4-digit code sent to ${email}`}
      footer={
        <div className="flex items-center justify-center gap-1">
          {timeLeft > 0 ? (
            <>
              <span className="text-[#7B1125] font-semibold">Resend Code in</span>
              <span className="text-gray-500 font-medium">00:{timeLeft.toString().padStart(2, '0')}</span>
            </>
          ) : (
            <button 
              type="button" 
              onClick={handleResend}
              className="text-[#7B1125] font-semibold hover:underline focus:outline-none"
            >
              Resend Code
            </button>
          )}
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-8">
        <div>
          <div className="flex justify-between gap-2 px-1">
            {otp.map((digit, index) => (
              <input
                key={index}
                ref={(el) => { inputRefs.current[index] = el; }}
                type="text"
                // maxLength={6}
                maxLength={4}
                value={digit}
                onChange={(e) => handleChange(index, e)}
                onKeyDown={(e) => handleKeyDown(index, e)}
                className={`w-12 h-12 text-center border rounded-[10px] text-lg font-medium text-gray-900 bg-white focus:outline-none focus:ring-1 transition-colors ${
                  apiError 
                    ? 'border-red-600 focus:ring-red-600 focus:border-red-600' 
                    : 'border-gray-300 focus:ring-[#7B1125] focus:border-[#7B1125]'
                }`}
                placeholder="-"
              />
            ))}
          </div>
          {apiError && (
            <div className="flex items-center gap-1.5 mt-3 px-1 justify-center">
              <svg className="w-4 h-4 text-red-600" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
              <span className="text-sm font-medium text-red-600">
                {apiError}
              </span>
            </div>
          )}
        </div>

        <button
          type="submit"
          // disabled={loading || otp.join('').length !== 6}
          disabled={loading || otp.join('').length !== 4}
          className="w-full flex items-center justify-center gap-2 bg-[#7B1125] hover:bg-[#660e1f] text-white font-medium py-3 rounded-xl transition-colors disabled:opacity-70"
        >
          {loading ? "Verifying..." : "Verify"}
          {!loading && (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3" />
            </svg>
          )}
        </button>
      </form>
    </AuthCard>
  );
}
