import axios from 'axios'
import { encrypt } from '../utils/encryption'

export const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/',
  timeout: 10000,
})

http.interceptors.request.use((config) => {
  const useStationAuth = Boolean((config as { useStationAuth?: boolean }).useStationAuth);
  const token = useStationAuth
    ? localStorage.getItem('station_token')
    : localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  if (import.meta.env.VITE_PROJECT_TYPE === 'production' && config.data) {
    const rawPayload = config.data.data !== undefined ? config.data.data : config.data;
    const encryptedData = encrypt(rawPayload);
    if (encryptedData) {
      config.data = { data: encryptedData };
    }
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});


