import type { FormEvent } from 'react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthCard } from '../components/AuthCard';
import Joi from 'joi';
import { AuthAPI } from '../services/auth';

const emailSchema = Joi.string().email({ tlds: { allow: false } }).required().messages({
  'string.empty': 'Email is required',
  'string.email': 'Please enter a valid email address'
});

export function ResetPassword() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const navigate = useNavigate();

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setValidationError(null);
    setApiError(null);

    const { error } = emailSchema.validate(email);
    if (error) {
      setValidationError(error.details[0].message);
      return;
    }

    setLoading(true);
    try {
      await AuthAPI.sendOtp(email);
      setLoading(false);
      navigate('/verify', { state: { email } });
    } catch (err: any) {
      setLoading(false);
      const message = err.response?.data?.message || err.message || 'Failed to send verification code';
      setApiError(message);
    }
  };

  return (
    <AuthCard
      title="Reset password"
      subtitle="We'll send a verification code to your email"
      footer={
        <>
          Didn't receive code?{' '}
          <button 
            type="button" 
            className="text-[#7B1125] font-semibold hover:underline focus:outline-none"
            onClick={() => {/* Implement resend logic */}}
          >
            Resend
          </button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
              <svg className={`h-5 w-5 ${validationError || apiError ? 'text-red-600' : 'text-gray-400'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            </div>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={`w-full pl-11 pr-4 py-3 border rounded-xl text-[15px] outline-none transition-colors bg-white text-gray-800 placeholder-gray-500 ${
                validationError || apiError
                  ? 'border-red-600 focus:ring-1 focus:ring-red-600 focus:border-red-600'
                  : 'border-gray-300 focus:ring-1 focus:ring-[#7B1125] focus:border-[#7B1125]'
              }`}
              placeholder="Info@email.com"
            />
          </div>
          {(validationError || apiError) && (
            <div className="flex items-center gap-1.5 mt-2 px-1">
              <svg className="w-4 h-4 text-red-600" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
              <span className="text-sm font-medium text-red-600">
                {validationError || apiError}
              </span>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full flex items-center justify-center gap-2 bg-[#7B1125] hover:bg-[#660e1f] text-white font-medium py-3 rounded-xl transition-colors disabled:opacity-70 mt-2"
        >
          {loading ? "Sending..." : "Send Code"}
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
