import { http } from './api'

export interface OutletContext {
  id: string
  name: string
  code: string
  address?: string | null
  tin_no?: string | null
  manager_phone?: string | null
  owner_mobile?: string | null
  direct_number?: string | null
  gst_no?: string | null
  fssai_lic_no?: string | null
}

export interface OutletOption {
  id: string
  name: string
  outlet_code: string
  logo: string | null
}

export interface AuthApiResponse {
  token: string
  user: {
    id: string
    email: string
    phone: string | null
    role_name: string
    role_short_name: string
    permissions: string[]
    outletId?: string | null
    outlet?: OutletContext | null
    has_passcode?: boolean
  }
}

interface LoginPayload {
  email: string
  password: string
}

interface OutletLoginPayload {
  email: string
  password: string
  outletId: string
}

export const AuthAPI = {
  login: async (payload: LoginPayload): Promise<AuthApiResponse> => {
    const response = await http.post('/auth/admin-login', { data: payload })
    
    const resData = response.data.data;
    
    return {
      token: resData.token,
      user: {
        id: resData.id,
        email: resData.email,
        phone: resData.phone,
        role_name: resData.role_name,
        role_short_name: resData.role_short_name,
        permissions: resData.permissions || [],
      },
    }
  },
  getOutlets: async (): Promise<OutletOption[]> => {
    const response = await http.get('/auth/outlet-list')
    return (response.data?.data as OutletOption[]) || []
  },
  outletLogin: async (payload: OutletLoginPayload): Promise<AuthApiResponse> => {
    const response = await http.post('/auth/outlet-login', { data: payload })

    const resData = response.data.data;

    return {
      token: resData.token,
      user: {
        id: resData.id,
        email: resData.email,
        phone: resData.phone,
        role_name: resData.role_name,
        role_short_name: resData.role_short_name,
        permissions: resData.permissions || [],
        outletId: resData.outletId ?? resData.outlet?.id ?? null,
        outlet: resData.outlet ?? null,
        has_passcode: !!resData.has_passcode,
      },
    }
  },
  verifyPasscode: async (passcode: string): Promise<{ verified: boolean }> => {
    const response = await http.post('/auth/verify-passcode', {
      data: { passcode },
    })
    return { verified: !!response.data?.data?.verified }
  },
  setPasscode: async (passcode: string): Promise<any> => {
    const response = await http.post('/auth/set-passcode', {
      data: { passcode },
    })
    return response.data
  },
  sendOtp: async (email: string): Promise<any> => {
    const response = await http.post(`/auth/send-otp/${email}`)
    return response.data
  },
  verifyOtp: async (email: string, otp: string): Promise<any> => {
    const response = await http.post('/auth/verify-otp', {
      data: {
        email,
        otp
      }
    });
    return response.data;
  },
  changePassword: async (payload: any): Promise<any> => {
    const response = await http.put('/auth/change-password', {
      data: payload
    });
    return response.data;
  },
}

