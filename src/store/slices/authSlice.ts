/* eslint-disable @typescript-eslint/no-explicit-any */
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { AuthAPI } from '../../services/auth';
import {
  StationAuthAPI,
  StationAuthConflictError,
  type StationDevice,
  type StationSession,
} from '../../services/stationAuth';
import { getDeviceFingerprint, getDeviceLabel } from '../../utils/deviceFingerprint';

export interface OutletContext {
  id: string;
  name: string;
  code: string;
  address?: string | null;
  tin_no?: string | null;
  manager_phone?: string | null;
  owner_mobile?: string | null;
  direct_number?: string | null;
  gst_no?: string | null;
  fssai_lic_no?: string | null;
}

export interface AuthUser {
  id: string;
  email: string;
  phone: string | null;
  role_name: string;
  role_short_name: string;
  permissions: string[];
  outletId?: string | null;
  outlet?: OutletContext | null;
  has_passcode?: boolean;
  station_session_id?: string | null;
  device_id?: string | null;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface OutletLoginPayload {
  email: string;
  password: string;
  outletId: string;
}

export interface StationLoginPayload {
  username: string;
  password: string;
  outletId?: string;
}

export interface StationForceLoginPayload extends StationLoginPayload {
  revoke_session_ids: string[];
}

export interface BillingUserLoginPayload {
  email: string;
  password: string;
}

interface AuthState {
  user: AuthUser | null;
  token: string | null;
  stationToken: string | null;
  stationDevice: StationDevice | null;
  stationSession: StationSession | null;
  stationOutlet: OutletContext | null;
  loading: boolean;
  error: string | null;
  locked: boolean;
}

const LOCK_KEY = 'billing_locked';
const STATION_TOKEN_KEY = 'station_token';
const STATION_DEVICE_KEY = 'station_device';
const STATION_SESSION_KEY = 'station_session';
const STATION_OUTLET_KEY = 'station_outlet';

function persistStation(
  token: string | null,
  device: StationDevice | null,
  session: StationSession | null,
  outlet: OutletContext | null,
) {
  if (token) localStorage.setItem(STATION_TOKEN_KEY, token);
  else localStorage.removeItem(STATION_TOKEN_KEY);

  if (device) localStorage.setItem(STATION_DEVICE_KEY, JSON.stringify(device));
  else localStorage.removeItem(STATION_DEVICE_KEY);

  if (session) localStorage.setItem(STATION_SESSION_KEY, JSON.stringify(session));
  else localStorage.removeItem(STATION_SESSION_KEY);

  if (outlet) localStorage.setItem(STATION_OUTLET_KEY, JSON.stringify(outlet));
  else localStorage.removeItem(STATION_OUTLET_KEY);
}

function clearUserStorage() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  localStorage.removeItem(LOCK_KEY);
}

function clearStationStorage() {
  localStorage.removeItem(STATION_TOKEN_KEY);
  localStorage.removeItem(STATION_DEVICE_KEY);
  localStorage.removeItem(STATION_SESSION_KEY);
  localStorage.removeItem(STATION_OUTLET_KEY);
}

function loadFromStorage(): Omit<AuthState, 'loading' | 'error'> {
  try {
    const token = localStorage.getItem('token');
    const userRaw = localStorage.getItem('user');
    const user = userRaw ? (JSON.parse(userRaw) as AuthUser) : null;
    const locked = !!token && localStorage.getItem(LOCK_KEY) === '1';

    const stationToken = localStorage.getItem(STATION_TOKEN_KEY);
    const stationDeviceRaw = localStorage.getItem(STATION_DEVICE_KEY);
    const stationSessionRaw = localStorage.getItem(STATION_SESSION_KEY);
    const stationOutletRaw = localStorage.getItem(STATION_OUTLET_KEY);

    return {
      user,
      token,
      locked,
      stationToken,
      stationDevice: stationDeviceRaw
        ? (JSON.parse(stationDeviceRaw) as StationDevice)
        : null,
      stationSession: stationSessionRaw
        ? (JSON.parse(stationSessionRaw) as StationSession)
        : null,
      stationOutlet: stationOutletRaw
        ? (JSON.parse(stationOutletRaw) as OutletContext)
        : null,
    };
  } catch {
    return {
      user: null,
      token: null,
      locked: false,
      stationToken: null,
      stationDevice: null,
      stationSession: null,
      stationOutlet: null,
    };
  }
}

const persisted = loadFromStorage();

const initialState: AuthState = {
  ...persisted,
  loading: false,
  error: null,
};

function applyStationConnect(
  state: AuthState,
  payload: {
    station_token: string;
    device: StationDevice;
    session: StationSession;
    outlet?: OutletContext | null;
  },
) {
  state.stationToken = payload.station_token;
  state.stationDevice = payload.device;
  state.stationSession = payload.session;
  state.stationOutlet = payload.outlet || null;
  state.error = null;
  persistStation(
    payload.station_token,
    payload.device,
    payload.session,
    payload.outlet || null,
  );
}

function clearUserState(state: AuthState) {
  state.user = null;
  state.token = null;
  state.locked = false;
  clearUserStorage();
}

function clearStationState(state: AuthState) {
  state.stationToken = null;
  state.stationDevice = null;
  state.stationSession = null;
  state.stationOutlet = null;
  clearStationStorage();
}

export const loginUser = createAsyncThunk(
  'auth/login',
  async (payload: LoginPayload, { rejectWithValue }) => {
    try {
      return await AuthAPI.login(payload);
    } catch (err: any) {
      const message = err.response?.data?.message || err.message || 'Login failed';
      return rejectWithValue(message);
    }
  },
);

/** @deprecated Prefer station connect + billingUserLoginOnStation */
export const outletLoginUser = createAsyncThunk(
  'auth/outletLogin',
  async (payload: OutletLoginPayload, { rejectWithValue }) => {
    try {
      return await AuthAPI.outletLogin(payload);
    } catch (err: any) {
      const message = err.response?.data?.message || err.message || 'Login failed';
      return rejectWithValue(message);
    }
  },
);

export const connectStation = createAsyncThunk(
  'auth/connectStation',
  async (payload: StationLoginPayload, { rejectWithValue }) => {
    try {
      return await StationAuthAPI.connect({
        username: payload.username,
        password: payload.password,
        outletId: payload.outletId,
        fingerprint: getDeviceFingerprint(),
        device_label: getDeviceLabel(),
      });
    } catch (err: any) {
      if (err instanceof StationAuthConflictError) {
        return rejectWithValue({
          conflict: true,
          message: err.message,
          active_sessions: err.active_sessions,
          device: err.device,
        });
      }
      const message =
        err.response?.data?.message || err.message || 'Station connect failed';
      return rejectWithValue({ conflict: false, message });
    }
  },
);

export const forceConnectStation = createAsyncThunk(
  'auth/forceConnectStation',
  async (payload: StationForceLoginPayload, { rejectWithValue }) => {
    try {
      return await StationAuthAPI.forceConnect({
        username: payload.username,
        password: payload.password,
        fingerprint: getDeviceFingerprint(),
        device_label: getDeviceLabel(),
        revoke_session_ids: payload.revoke_session_ids,
      });
    } catch (err: any) {
      const message =
        err.response?.data?.message || err.message || 'Force connect failed';
      return rejectWithValue(message);
    }
  },
);

export const billingUserLoginOnStation = createAsyncThunk(
  'auth/billingUserLoginOnStation',
  async (payload: BillingUserLoginPayload, { rejectWithValue }) => {
    try {
      return await StationAuthAPI.billingUserLogin(payload);
    } catch (err: any) {
      const message =
        err.response?.data?.message || err.message || 'Billing user login failed';
      return rejectWithValue(message);
    }
  },
);

export const billingUserLogoutFromStation = createAsyncThunk(
  'auth/billingUserLogoutFromStation',
  async (_, { rejectWithValue }) => {
    try {
      await StationAuthAPI.billingUserLogout();
      return true;
    } catch (err: any) {
      // Still clear local user even if network fails
      const message =
        err.response?.data?.message || err.message || 'Billing user logout failed';
      return rejectWithValue(message);
    }
  },
);

export const disconnectStation = createAsyncThunk(
  'auth/disconnectStation',
  async () => {
    try {
      await StationAuthAPI.logout();
    } catch {
      // ignore — clear local anyway
    }
    return true;
  },
);

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    /** Clears billing user + station (full exit). */
    logout(state) {
      clearUserState(state);
      clearStationState(state);
      state.error = null;
    },
    /** Clears billing user only; station stays connected. */
    clearBillingUser(state) {
      clearUserState(state);
      state.error = null;
      if (state.stationSession) {
        state.stationSession = {
          ...state.stationSession,
          billing_user_id: null,
          billing_user_name: null,
        };
        localStorage.setItem(
          STATION_SESSION_KEY,
          JSON.stringify(state.stationSession),
        );
      }
    },
    /** Station was force-kicked elsewhere. */
    stationKicked(state) {
      clearUserState(state);
      clearStationState(state);
      state.error = null;
    },
    clearAuthError(state) {
      state.error = null;
    },
    lockScreen(state) {
      if (state.token) {
        state.locked = true;
        localStorage.setItem(LOCK_KEY, '1');
      }
    },
    unlockScreen(state) {
      state.locked = false;
      localStorage.removeItem(LOCK_KEY);
    },
    patchStationSession(state, action: { payload: StationSession }) {
      state.stationSession = action.payload;
      localStorage.setItem(STATION_SESSION_KEY, JSON.stringify(action.payload));
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loginUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload.user;
        state.token = action.payload.token;
        localStorage.setItem('token', action.payload.token);
        localStorage.setItem('user', JSON.stringify(action.payload.user));
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) ?? 'Login failed';
      })
      .addCase(outletLoginUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(outletLoginUser.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload.user;
        state.token = action.payload.token;
        state.locked = false;
        localStorage.setItem('token', action.payload.token);
        localStorage.setItem('user', JSON.stringify(action.payload.user));
        localStorage.removeItem(LOCK_KEY);
      })
      .addCase(outletLoginUser.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) ?? 'Login failed';
      })
      .addCase(connectStation.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(connectStation.fulfilled, (state, action) => {
        state.loading = false;
        applyStationConnect(state, action.payload);
      })
      .addCase(connectStation.rejected, (state, action) => {
        state.loading = false;
        const payload = action.payload as any;
        if (payload?.conflict) {
          state.error = null;
        } else {
          state.error = payload?.message || 'Station connect failed';
        }
      })
      .addCase(forceConnectStation.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(forceConnectStation.fulfilled, (state, action) => {
        state.loading = false;
        clearUserState(state);
        applyStationConnect(state, action.payload);
      })
      .addCase(forceConnectStation.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) ?? 'Force connect failed';
      })
      .addCase(billingUserLoginOnStation.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(billingUserLoginOnStation.fulfilled, (state, action) => {
        state.loading = false;
        const data = action.payload;
        const user: AuthUser = {
          id: data.id,
          email: data.email,
          phone: data.phone,
          role_name: data.role_name,
          role_short_name: data.role_short_name,
          permissions: data.permissions || [],
          outletId: data.outletId ?? data.outlet?.id ?? null,
          outlet: data.outlet ?? null,
          has_passcode: !!data.has_passcode,
          station_session_id: data.station_session_id,
          device_id: data.device_id,
        };
        state.user = user;
        state.token = data.token;
        state.locked = false;
        state.stationDevice = data.device;
        state.stationSession = data.session;
        state.stationOutlet = data.outlet;
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(user));
        localStorage.removeItem(LOCK_KEY);
        persistStation(
          state.stationToken,
          data.device,
          data.session,
          data.outlet,
        );
      })
      .addCase(billingUserLoginOnStation.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) ?? 'Billing user login failed';
      })
      .addCase(billingUserLogoutFromStation.fulfilled, (state) => {
        clearUserState(state);
        if (state.stationSession) {
          state.stationSession = {
            ...state.stationSession,
            billing_user_id: null,
            billing_user_name: null,
          };
          localStorage.setItem(
            STATION_SESSION_KEY,
            JSON.stringify(state.stationSession),
          );
        }
      })
      .addCase(billingUserLogoutFromStation.rejected, (state) => {
        // Clear local user anyway so UI can return to cashier login
        clearUserState(state);
      })
      .addCase(disconnectStation.fulfilled, (state) => {
        clearUserState(state);
        clearStationState(state);
        state.error = null;
      });
  },
});

export const {
  logout,
  clearBillingUser,
  stationKicked,
  clearAuthError,
  lockScreen,
  unlockScreen,
  patchStationSession,
} = authSlice.actions;
export default authSlice.reducer;
