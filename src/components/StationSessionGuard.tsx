import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import {
  clearBillingUser,
  patchStationSession,
  stationKicked,
} from '../store/slices/authSlice';
import { StationAuthAPI } from '../services/stationAuth';
import { clearPersistedQueryCache } from '../services/queryClient';

const HEARTBEAT_MS = 30_000;
const STATUS_MS = 20_000;

/**
 * Keeps the station session alive and detects force-logout / kick from another PC.
 * Also clears the billing-user session when an admin resets that user's password.
 */
export function StationSessionGuard({ children }: { children: React.ReactNode }) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const stationToken = useAppSelector((s) => s.auth.stationToken);
  const userToken = useAppSelector((s) => s.auth.token);
  const kicking = useRef(false);

  useEffect(() => {
    if (!stationToken) return;
    let active = true;
    let userKickInFlight = false;

    const handleKick = async (message: string) => {
      if (!active || kicking.current) return;
      kicking.current = true;
      await clearPersistedQueryCache().catch(() => undefined);
      dispatch(stationKicked());
      toast.error(message);
      navigate('/login-billing-station', { replace: true });
    };

    const handleBillingUserKick = async () => {
      if (!active || userKickInFlight || !userToken) return;
      userKickInFlight = true;
      await clearPersistedQueryCache().catch(() => undefined);
      if (!active) return;
      dispatch(clearBillingUser());
      toast.error('Your password was reset. Please sign in again.');
      navigate('/billing-user-login', { replace: true });
    };

    const beat = async () => {
      try {
        await StationAuthAPI.heartbeat();
      } catch (err: any) {
        const status = err?.response?.status;
        if (status === 401 || status === 403) {
          await handleKick(
            'This billing station was logged out from another device',
          );
        }
      }
    };

    const pollStatus = async () => {
      try {
        const data = await StationAuthAPI.status();
        if (!active) return;
        if (data?.session) {
          dispatch(patchStationSession(data.session));
        }
        if (userToken && data && data.billing_user_logged_in === false) {
          await handleBillingUserKick();
        }
      } catch (err: any) {
        const status = err?.response?.status;
        if (status === 401 || status === 403) {
          await handleKick(
            'This billing station was logged out from another device',
          );
        }
      }
    };

    void beat();
    void pollStatus();
    const heartbeatTimer = window.setInterval(() => void beat(), HEARTBEAT_MS);
    const statusTimer = window.setInterval(() => void pollStatus(), STATUS_MS);

    return () => {
      active = false;
      window.clearInterval(heartbeatTimer);
      window.clearInterval(statusTimer);
    };
  }, [stationToken, userToken, dispatch, navigate]);

  return <>{children}</>;
}
