import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";

const baseURL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";
const ACCESS_KEY = "rfid_access";
const REFRESH_KEY = "rfid_refresh";

export const api = axios.create({
  baseURL,
  headers: { "Content-Type": "application/json" }
});

export function setAccessToken(token: string | null) {
  if (token) api.defaults.headers.common["Authorization"] = `Bearer ${token}`;
  else delete api.defaults.headers.common["Authorization"];
}

type RetriableRequest = InternalAxiosRequestConfig & { _retry?: boolean };

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as RetriableRequest | undefined;
    const status = error.response?.status;

    if (!original || status !== 401 || original._retry || original.url?.includes("/api/auth/token/refresh/")) {
      return Promise.reject(error);
    }

    const refresh = localStorage.getItem(REFRESH_KEY);
    if (!refresh) {
      localStorage.removeItem(ACCESS_KEY);
      localStorage.removeItem(REFRESH_KEY);
      setAccessToken(null);
      return Promise.reject(error);
    }

    try {
      original._retry = true;
      const refreshResponse = await axios.post(`${baseURL}/api/auth/token/refresh/`, { refresh }, {
        headers: { "Content-Type": "application/json" }
      });
      const access = refreshResponse.data?.access as string | undefined;
      if (!access) throw new Error("No access token returned");
      localStorage.setItem(ACCESS_KEY, access);
      setAccessToken(access);
      original.headers = original.headers || {};
      original.headers.Authorization = `Bearer ${access}`;
      return api(original);
    } catch (refreshError) {
      localStorage.removeItem(ACCESS_KEY);
      localStorage.removeItem(REFRESH_KEY);
      setAccessToken(null);
      return Promise.reject(refreshError);
    }
  }
);
