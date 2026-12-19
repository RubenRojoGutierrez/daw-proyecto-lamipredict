// ============================================================
// ARCHIVO: frontend/src/api/axios.js
// FUNCIONALIDAD: Instancia centralizada de Axios para consumir la
//   API REST de LamiPredict. Inyecta el JWT en rutas protegidas,
//   tolera el arranque en frío de Render (45s), interpreta errores
//   RFC 9457 (application/problem+json), gestiona caducidad 401
//   y muestra notificaciones mediante ui.store.js.
//
// ÍNDICE:
//   1. Importaciones y constantes de configuración
//      1.1. Normalización de VITE_API_URL
//      1.2. Timeout adaptado a arranque en frío
//   2. Instancia compartida de Axios
//   3. Utilidades de mapeo de errores (RFC 9457)
//      3.1. esRutaAuthPublica — Excluye login y register del JWT
//      3.2. extraerMensajeError — Lectura de problem+json y fallos de red
//   4. Interceptor de peticiones (inyección de JWT)
//   5. Interceptor de respuestas (401, RFC 9457 y toasts)
//      5.1. Ignorar peticiones canceladas
//      5.2. Gestión deduplicada de 401 fuera de login/register
//      5.3. Notificación del resto de errores HTTP o de red
//   6. Exportación del módulo
// ============================================================

// --- 1. Importaciones y constantes de configuración ---
import axios from 'axios';
import { useAuthStore } from '../stores/auth.store';
import { useUiStore } from '../stores/ui.store';
import router from '../router';

// 1.1. Normalización de VITE_API_URL (sin barra final para evitar "//")
const DEFAULT_API_URL = 'http://localhost:3000/api';
const rawBaseUrl = import.meta.env.VITE_API_URL?.trim() || DEFAULT_API_URL;
const API_BASE_URL = String(rawBaseUrl).replace(/\/+$/, '');

// 1.2. Timeout adaptado a arranque en frío (~30-40s en plan gratuito de Render)
const REQUEST_TIMEOUT_MS = 45000;

// --- 2. Instancia compartida de Axios ---
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: REQUEST_TIMEOUT_MS,
  headers: { 'Content-Type': 'application/json' },
});

// --- 3. Utilidades de mapeo de errores (RFC 9457) ---

// 3.1. esRutaAuthPublica — Excluye login y register del JWT
function esRutaAuthPublica(url = '') {
  const ruta = String(url || '');
  return ruta.includes('/auth/login') || ruta.includes('/auth/register');
}

// 3.2. extraerMensajeError — Lectura de problem+json y fallos de red
function extraerMensajeError(err) {
  const status = err.response?.status;
  const data = err.response?.data;

  // Prioriza el campo detail estándar de application/problem+json (RFC 9457)
  if (typeof data?.detail === 'string' && data.detail.trim() !== '') {
    return data.detail.trim();
  }

  // Respaldo si el servidor devuelve únicamente title
  if (typeof data?.title === 'string' && data.title.trim() !== '') {
    return data.title.trim();
  }

  if (err.code === 'ECONNABORTED') {
    return 'La petición tardó demasiado. Si el servidor estaba en reposo, inténtalo de nuevo en unos segundos.';
  }

  if (!err.response) {
    return 'No se pudo conectar con el servidor. Comprueba tu conexión o espera a que el servicio arranque.';
  }

  if (status === 403) {
    return 'No tienes permisos para realizar esta acción.';
  }
  if (status === 404) {
    return 'No se encontró el recurso solicitado.';
  }
  if (status === 422) {
    return 'Hay datos no válidos en el formulario. Revísalos e inténtalo de nuevo.';
  }
  if (status >= 500) {
    return 'Error interno del servidor. Inténtalo de nuevo más tarde.';
  }

  return 'Error de comunicación con el servidor.';
}

// --- 4. Interceptor de peticiones (inyección de JWT) ---
api.interceptors.request.use(
  (config) => {
    const authStore = useAuthStore();

    if (authStore.token && !esRutaAuthPublica(config.url)) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${authStore.token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// --- 5. Interceptor de respuestas (401, RFC 9457 y toasts) ---
api.interceptors.response.use(
  (response) => response,
  (err) => {
    // 5.1. Ignorar peticiones canceladas (p. ej. al desmontar vistas con polling)
    if (axios.isCancel(err) || err.code === 'ERR_CANCELED') {
      return Promise.reject(err);
    }

    const uiStore = useUiStore();
    const authStore = useAuthStore();
    const status = err.response?.status;
    const silencioso = Boolean(err.config?.silentError);

    // 5.2. Gestión deduplicada de 401 fuera de login/register
    if (status === 401 && !esRutaAuthPublica(err.config?.url)) {
      const yaEnLogin = router.currentRoute.value?.path === '/login';
      const habiaSesion = Boolean(authStore.token);

      authStore.logout();

      if (!yaEnLogin) {
        if (habiaSesion && !silencioso) {
          uiStore.error('Sesión expirada o no válida. Inicia sesión de nuevo.');
        }
        router.push('/login');
      }

      return Promise.reject(err);
    }

    // 5.3. Notificación del resto de errores HTTP o de red
    if (!silencioso) {
      uiStore.error(extraerMensajeError(err));
    }

    return Promise.reject(err);
  }
);

// --- 6. Exportación del módulo ---
export default api;