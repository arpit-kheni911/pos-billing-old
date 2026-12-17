import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { patchStationSession, stationKicked } from '../store/slices/authSlice';
import { StationAuthAPI } from '../services/stationAuth';
import { clearPersistedQueryCache } from '../services/queryClient';

const HEARTBEAT_MS = 30_000;
const STATUS_MS = 20_000;

/**
 * Keeps the station session alive and detects force-logout / kick from another PC.
 */
export function StationSessionGuard({ children }: { children: React.ReactNode }) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const stationToken = useAppSelector((s) => s.auth.stationToken);
  const kicking = useRef(false);

  useEffect(() => {
    if (!stationToken) return;

    const handleKick = async (message: string) => {
      if (kicking.current) return;
      kicking.current = true;
      await clearPersistedQueryCache().catch(() => undefined);
      dispatch(stationKicked());
      toast.error(message);
      navigate('/login-billing-station', { replace: true });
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
        if (data?.session) {
          dispatch(patchStationSession(data.session));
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
      window.clearInterval(heartbeatTimer);
      window.clearInterval(statusTimer);
    };
  }, [stationToken, dispatch, navigate]);

  return <>{children}</>;
}
