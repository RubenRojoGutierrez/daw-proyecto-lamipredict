import axios from 'axios';
import { useAuthStore } from '../stores/auth.store';
import { useUiStore } from '../stores/ui.store';
import router from '../router';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000/api',
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const authStore = useAuthStore();
  if (authStore.token) {
    config.headers.Authorization = `Bearer ${authStore.token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (err) => {
    const uiStore = useUiStore();
    const authStore = useAuthStore();
    const status = err.response?.status;
    const problemDetail = err.response?.data?.detail;

    if (status === 401 && !err.config?.url?.includes('/auth/login')) {
      authStore.logout();
      uiStore.error('Sesión expirada o no válida. Inicia sesión de nuevo.');
      router.push('/login');
      return Promise.reject(err);
    }

    const message =
      problemDetail ||
      (status === 403
        ? 'No tienes permisos para realizar esta acción.'
        : 'Error de comunicación con el servidor.');

    uiStore.error(message);
    return Promise.reject(err);
  }
);

export default api;