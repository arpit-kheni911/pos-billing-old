import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { FaEye, FaEyeSlash } from 'react-icons/fa';
import userImage from '../assets/images/user.png';
import { BillingSideCards } from './BillingSideCards';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import {
  clearAuthError,
  connectStation,
  forceConnectStation,
} from '../store/slices/authSlice';
import { useNavigate } from 'react-router-dom';
import { StationConflictModal } from '../components/StationConflictModal';
import type { StationSession } from '../services/stationAuth';

export function BillingLoginPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const auth = useAppSelector((state) => state.auth);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [conflictOpen, setConflictOpen] = useState(false);
  const [conflictSessions, setConflictSessions] = useState<StationSession[]>([]);
  const [conflictStationName, setConflictStationName] = useState('');

  useEffect(() => {
    if (auth.stationToken && auth.token) {
      navigate('/dashboard', { replace: true });
      return;
    }
    if (auth.stationToken && !auth.token) {
      navigate('/billing-user-login', { replace: true });
    }
  }, [auth.stationToken, auth.token, navigate]);

  useEffect(() => {
    return () => {
      dispatch(clearAuthError());
    };
  }, [dispatch]);

  async function handleLogin(event?: FormEvent) {
    event?.preventDefault();
    setValidationError(null);

    const user = username.trim();
    if (!user || !password) {
      setValidationError('Station username and password are required');
      return;
    }

    const result = await dispatch(
      connectStation({
        username: user,
        password,
      }),
    );

    if (connectStation.fulfilled.match(result)) {
      navigate('/billing-user-login', { replace: true });
      return;
    }

    const payload = result.payload as any;
    if (payload?.conflict) {
      setConflictSessions(payload.active_sessions || []);
      setConflictStationName(payload.device?.name || user);
      setConflictOpen(true);
      return;
    }
  }

  async function handleForce(sessionIds: string[]) {
    const result = await dispatch(
      forceConnectStation({
        username: username.trim(),
        password,
        revoke_session_ids: sessionIds,
      }),
    );
    if (forceConnectStation.fulfilled.match(result)) {
      setConflictOpen(false);
      navigate('/billing-user-login', { replace: true });
    }
  }

  return (
    <>
      <div className="hidden lg:flex fixed right-0 top-1/2 -translate-y-1/2 ">
        <BillingSideCards active="station" />
      </div>
      <div className="lg:hidden mt-1 flex justify-center w-full">
        <div className="flex flex-row gap-3">
          <BillingSideCards active="station" />
        </div>
      </div>
      <div className="w-full max-w-xs sm:max-w-[30rem] lg:max-w-[40rem] min-w-0 px-3 pt-2 sm:px-6 sm:pt-6 lg:pt-8">
        <div className="w-full min-h-[520px] sm:min-h-[560px] mx-auto bg-white rounded-[20px] sm:rounded-[28px] shadow-xl p-5 sm:p-8 lg:p-20 flex flex-col justify-center mt-0 sm:-mt-9">
          <div className="flex justify-center mb-4">
            <img
              src={userImage}
              alt="User"
              className="w-16 h-16 sm:w-20 sm:h-20 lg:w-24 lg:h-24 object-contain -mt-6 sm:-mt-8 lg:-mt-12 shadow-none drop-shadow-none"
            />
          </div>

          <div className="mb-3 sm:mb-4 lg:mb-5 text-center -mt-2 sm:-mt-4 lg:-mt-8">
            <h2 className="text-base sm:text-xl lg:text-2xl font-normal text-gray-900 font-serif">
              Connect Your
              <span className="text-[#7B1125]"> Billing Station</span>
            </h2>
            <p className="text-xs sm:text-sm text-gray-500 mt-1 sm:mt-2 font-semibold px-1">
              Enter the station username and password from Device Management
            </p>
          </div>

          <form className="space-y-3 sm:space-y-4" onSubmit={handleLogin}>
            <div>
              <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-2">
                Station username
              </label>
              <input
                type="text"
                autoComplete="username"
                placeholder="e.g. surat-pos-1"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full h-10 sm:h-11 px-3 sm:px-4 text-sm sm:text-base border border-gray-300 rounded-lg sm:rounded-xl focus:outline-none focus:ring-2 focus:ring-[#7B1125]"
              />
            </div>

            <div>
              <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-2">
                Station password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter station password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full h-10 sm:h-11 px-3 sm:px-4 pr-10 sm:pr-12 text-sm sm:text-base border border-gray-300 rounded-lg sm:rounded-xl focus:outline-none focus:ring-2 focus:ring-[#7B1125]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 text-gray-500"
                >
                  {showPassword ? (
                    <FaEyeSlash size={16} className="sm:w-[18px] sm:h-[18px]" />
                  ) : (
                    <FaEye size={16} className="sm:w-[18px] sm:h-[18px]" />
                  )}
                </button>
              </div>
            </div>

            {(validationError || auth.error) && (
              <div className="flex items-center gap-1.5 px-1">
                <svg
                  className="w-4 h-4 text-red-600 shrink-0"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
                    clipRule="evenodd"
                  />
                </svg>
                <span className="text-xs sm:text-sm font-medium text-red-600">
                  {validationError || auth.error}
                </span>
              </div>
            )}

            <button
              type="submit"
              disabled={auth.loading}
              className="w-full flex items-center justify-center gap-2 bg-[#7B1125] hover:bg-[#660e1f] text-white font-medium py-2.5 sm:py-3 rounded-lg sm:rounded-xl transition-colors disabled:opacity-70 mt-2 text-sm sm:text-base"
            >
              {auth.loading ? 'Connecting…' : 'Connect station'}
              {!auth.loading && (
                <svg
                  className="w-4 h-4 sm:w-5 sm:h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M14 5l7 7m0 0l-7 7m7-7H3"
                  />
                </svg>
              )}
            </button>
          </form>
        </div>
      </div>

      <StationConflictModal
        open={conflictOpen}
        stationName={conflictStationName}
        sessions={conflictSessions}
        loading={auth.loading}
        onCancel={() => setConflictOpen(false)}
        onConfirm={(ids) => void handleForce(ids)}
      />
    </>
  );
}
