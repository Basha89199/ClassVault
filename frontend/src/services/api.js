import axios from "axios";

const defaultBaseURL = import.meta.env.PROD
  ? "/api/"
  : "http://127.0.0.1:8000/api/";
const configuredBaseURL = import.meta.env.VITE_API_BASE_URL || defaultBaseURL;
const baseURL = configuredBaseURL.replace(/\/+$/, "");
const AUTH_STORAGE_KEY = "classvault.auth";

export const EMAIL_FORMAT_ERROR =
  "Please enter a valid email address, for example student@gmail.com.";

export const api = axios.create({
  baseURL,
  headers: {
    "Content-Type": "application/json"
  }
});

let refreshPromise = null;

export function getStoredTokens() {
  const serialized = sessionStorage.getItem(AUTH_STORAGE_KEY);

  if (!serialized) {
    return null;
  }

  try {
    return JSON.parse(serialized);
  } catch {
    sessionStorage.removeItem(AUTH_STORAGE_KEY);
    return null;
  }
}

export function saveTokens(access, refresh) {
  sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ access, refresh }));
}

export function clearTokens() {
  sessionStorage.removeItem(AUTH_STORAGE_KEY);
}

api.interceptors.request.use((config) => {
  const tokens = getStoredTokens();

  if (tokens?.access) {
    config.headers.Authorization = `Bearer ${tokens.access}`;
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const tokens = getStoredTokens();

    if (
      error.response?.status !== 401 ||
      !originalRequest ||
      originalRequest._retry ||
      originalRequest.url?.includes("/token/") ||
      !tokens?.refresh
    ) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      if (!refreshPromise) {
        refreshPromise = axios
          .post(`${baseURL}/token/refresh/`, { refresh: tokens.refresh })
          .then((response) => {
            const access = response.data?.access;

            if (!access) {
              throw new Error("The token refresh response did not include an access token.");
            }

            saveTokens(access, response.data.refresh || tokens.refresh);
            return access;
          })
          .finally(() => {
            refreshPromise = null;
          });
      }

      const access = await refreshPromise;
      originalRequest.headers.Authorization = `Bearer ${access}`;
      return api(originalRequest);
    } catch (refreshError) {
      clearTokens();
      window.dispatchEvent(new Event("classvault:auth-expired"));
      return Promise.reject(refreshError);
    }
  }
);

export function getErrorMessage(error, fallback = "Something went wrong. Please try again.") {
  const data = error?.response?.data;

  if (typeof data?.detail === "string") {
    return data.detail;
  }

  if (typeof data?.message === "string") {
    return data.message;
  }

  if (data && typeof data === "object") {
    const messages = Object.entries(data).flatMap(([field, value]) => {
      const fieldMessages = collectErrorMessages(value);

      if (field === "detail" || field === "non_field_errors") {
        return fieldMessages;
      }

      const label = field.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
      return fieldMessages.map((message) => `${label}: ${message}`);
    });

    if (messages.length) {
      return messages.join(" ");
    }
  }

  if (error?.code === "ERR_NETWORK") {
    return "We couldn’t reach ClassVault. Check that the backend is running and try again.";
  }

  return fallback;
}

export function getEmailValidationError(error) {
  const emailMessages = collectErrorMessages(error?.response?.data?.email);

  return emailMessages.some((message) => /valid email address/i.test(message))
    ? EMAIL_FORMAT_ERROR
    : "";
}

function collectErrorMessages(value) {
  if (typeof value === "string") {
    return [value];
  }

  if (Array.isArray(value)) {
    return value.flatMap(collectErrorMessages);
  }

  return [];
}
