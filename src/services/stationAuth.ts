import { http } from './api';
import type { OutletContext } from './auth';

export interface StationDevice {
  id: string;
  name: string;
  code?: string | null;
  username: string;
  device_type?: string;
  outlet_id: string;
  is_active?: boolean;
}

export interface StationSession {
  session_id: string;
  device_id: string;
  outlet_id: string;
  fingerprint?: string | null;
  device_label?: string | null;
  ip_address?: string | null;
  status: string;
  connected_at?: string;
  last_seen_at?: string;
  billing_user_id?: string | null;
  billing_user_name?: string | null;
}

export interface StationConnectResult {
  conflict: false;
  station_token: string;
  device: StationDevice;
  session: StationSession;
  outlet?: OutletContext | null;
}

export interface StationConflictResult {
  conflict: true;
  message: string;
  device: Pick<StationDevice, 'id' | 'name' | 'code' | 'username' | 'outlet_id'>;
  active_sessions: StationSession[];
}

export interface BillingUserOnStationResult {
  token: string;
  id: string;
  email: string;
  phone: string | null;
  first_name?: string | null;
  last_name?: string | null;
  role_name: string;
  role_short_name: string;
  permissions: string[];
  outletId: string;
  outlet: OutletContext;
  has_passcode: boolean;
  device: StationDevice;
  session: StationSession;
  station_session_id: string;
  device_id: string;
}

type AxiosConfig = { useStationAuth?: boolean };

function stationConfig(): AxiosConfig {
  return { useStationAuth: true };
}

export class StationAuthConflictError extends Error {
  conflict: true = true;
  active_sessions: StationSession[];
  device: StationConflictResult['device'];

  constructor(payload: StationConflictResult) {
    super(payload.message || 'Station already connected elsewhere');
    this.name = 'StationAuthConflictError';
    this.active_sessions = payload.active_sessions || [];
    this.device = payload.device;
  }
}

export const StationAuthAPI = {
  connect: async (payload: {
    username: string;
    password: string;
    fingerprint: string;
    device_label: string;
    outletId?: string;
  }): Promise<StationConnectResult> => {
    try {
      const response = await http.post('/auth/station-login', {
        data: {
          username: payload.username,
          password: payload.password,
          fingerprint: payload.fingerprint,
          device_label: payload.device_label,
          outletId: payload.outletId,
        },
      });
      return response.data.data as StationConnectResult;
    } catch (err: any) {
      if (err?.response?.status === 409 && err.response.data?.conflict) {
        const data = err.response.data.data || {};
        throw new StationAuthConflictError({
          conflict: true,
          message: err.response.data.message,
          device: data.device,
          active_sessions: data.active_sessions || [],
        });
      }
      throw err;
    }
  },

  forceConnect: async (payload: {
    username: string;
    password: string;
    fingerprint: string;
    device_label: string;
    revoke_session_ids: string[];
  }): Promise<StationConnectResult> => {
    const response = await http.post('/auth/station-login-force', {
      data: payload,
    });
    return response.data.data as StationConnectResult;
  },

  logout: async (): Promise<void> => {
    await http.post('/auth/station-logout', { data: {} }, stationConfig() as any);
  },

  heartbeat: async (): Promise<void> => {
    await http.post('/auth/station-heartbeat', { data: {} }, stationConfig() as any);
  },

  status: async (): Promise<{
    session: StationSession;
    device: StationDevice;
    outlet?: OutletContext;
    billing_user_logged_in: boolean;
  }> => {
    const response = await http.get('/auth/station-status', stationConfig() as any);
    return response.data.data;
  },

  billingUserLogin: async (payload: {
    email: string;
    password: string;
  }): Promise<BillingUserOnStationResult> => {
    const response = await http.post(
      '/auth/billing-user-login',
      { data: payload },
      stationConfig() as any,
    );
    return response.data.data as BillingUserOnStationResult;
  },

  billingUserLogout: async (): Promise<void> => {
    await http.post('/auth/billing-user-logout', { data: {} }, stationConfig() as any);
  },
};
