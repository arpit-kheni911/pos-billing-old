import type { FormEvent } from "react";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import { loginUser, clearAuthError } from "../store/slices/authSlice";
import { prefetchMasterCatalog } from "../store/thunks/prefetchMasterCatalog";
import { AuthCard } from "../components/AuthCard";
import Joi from "joi";

const emailSchema = Joi.string().email({ tlds: { allow: false } }).required().messages({
  'string.empty': 'Email is required',
  'string.email': 'Please enter a valid email address'
});

const passwordSchema = Joi.string().min(6).required().messages({
  'string.empty': 'Password is required',
  'string.min': 'Password must be at least 6 characters long'
});
export function LoginMail() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const auth = useAppSelector((state) => state.auth);
  
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (auth.token) {
      void dispatch(
        prefetchMasterCatalog({
          outlet_id: auth.user?.outletId || undefined,
        }),
      );
      navigate("/dashboard", { replace: true });
    }
  }, [auth.token, auth.user?.outletId, navigate, dispatch]);

  useEffect(() => {
    return () => {
      dispatch(clearAuthError());
    };
  }, [dispatch]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setValidationError(null);

    if (step === 1) {
      const { error } = emailSchema.validate(email);
      if (error) {
        setValidationError(error.details[0].message);
        return;
      }
      setStep(2);
    } else {
      const { error } = passwordSchema.validate(password);
      if (error) {
        setValidationError(error.details[0].message);
        return;
      }
      dispatch(loginUser({ email, password }));
    }
  }

  return (
    <AuthCard
      title={
        step === 1 ? (
          <>Welcome <span className="text-[#7B1125]">back</span></>
        ) : (
          "Enter password"
        )
      }
      subtitle={
        step === 1 ? "Sign in to continue" : `Signing in as ${email}`
      }
      footer={
        step === 1 ? (
          <>
            New user?{' '}
            <Link to="/register" style={{ color: '#7B1125' }} className="text-[#7B1125] font-semibold hover:underline">
              Contact Us
            </Link>
          </>
        ) : (
          <Link to="/forgot-password" style={{ color: '#7B1125' }} className="text-[#7B1125] font-semibold hover:underline">
            Forgot Password?
          </Link>
        )
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {step === 1 ? (
          <div>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                <svg className={`h-5 w-5 ${validationError || auth.error ? 'text-red-600' : 'text-gray-400'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
              </div>
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className={`w-full pl-11 pr-4 py-3 border rounded-xl text-[15px] outline-none transition-colors bg-white text-gray-800 placeholder-gray-500 ${
                  validationError || auth.error
                    ? 'border-red-600 focus:ring-1 focus:ring-red-600 focus:border-red-600'
                    : 'border-gray-300 focus:ring-1 focus:ring-[#7B1125] focus:border-[#7B1125]'
                }`}
                placeholder="Email address"
                
              />
            </div>
            {(validationError || auth.error) && (
              <div className="flex items-center gap-1.5 mt-2 px-1">
                <svg className="w-4 h-4 text-red-600" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
                <span className="text-sm font-medium text-red-600">
                  {validationError || auth.error}
                </span>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <svg className={`h-5 w-5 ${validationError || auth.error ? 'text-red-600' : 'text-gray-400'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                </div>
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className={`w-full pl-11 pr-11 py-3 border rounded-xl text-[15px] outline-none transition-colors bg-white text-gray-800 placeholder-gray-500 ${
                    validationError || auth.error
                      ? 'border-red-600 focus:ring-1 focus:ring-red-600 focus:border-red-600'
                      : 'border-gray-300 focus:ring-1 focus:ring-[#7B1125] focus:border-[#7B1125]'
                  }`}
                  placeholder="Password"
                  
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-gray-400 hover:text-gray-600 focus:outline-none"
                >
                  {showPassword ? (
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                    </svg>
                  ) : (
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.543 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                  )}
                </button>
              </div>
              {(validationError || auth.error) && (
                <div className="flex items-center gap-1.5 mt-2 px-1">
                  <svg className="w-4 h-4 text-red-600" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                  </svg>
                  <span className="text-sm font-medium text-red-600">
                    {validationError || auth.error}
                  </span>
                </div>
              )}
            </div>
            
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="rememberMe"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-4 h-4 accent-[#7B1125] cursor-pointer"
              />
              <label htmlFor="rememberMe" className="text-sm font-medium text-gray-700 cursor-pointer select-none">
                Keep me signed in
              </label>
            </div>
          </div>
        )}



        <button
          type="submit"
          disabled={auth.loading}
          className="w-full flex items-center justify-center gap-2 bg-[#7B1125] hover:bg-[#660e1f] text-white font-medium py-3 rounded-xl transition-colors disabled:opacity-70 mt-2"
        >
          {auth.loading ? "Signing in..." : (step === 1 ? "Continue" : "Sign In")}
          {!auth.loading && (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3" />
            </svg>
          )}
        </button>
      </form>
    </AuthCard>
  );
}
