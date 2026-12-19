// ============================================================
// ARCHIVO: frontend/src/stores/auth.store.js
// FUNCIONALIDAD: Store de Pinia para gestionar la sesión JWT del
//   frontend (token, perfil de usuario y rol). Incluye lectura
//   segura de localStorage, decodificación UTF-8 de JWT Base64URL,
//   detección local de expiración y acciones login / logout.
//
// ÍNDICE:
//   1. Importaciones y constantes de almacenamiento
//   2. Utilidades de JWT y almacenamiento seguro
//      2.1. decodeJwtPayload — Decodificación Base64URL + UTF-8
//      2.2. estaTokenExpirado — Validación de formato y campo exp
//      2.3. construirUsuarioDesdePayload — Perfil mínimo de respaldo
//      2.4. Helpers seguros de localStorage (leer / guardar / limpiar)
//   3. Definición del store (useAuthStore)
//      3.1. Estado inicial saneado y propiedades computadas
//      3.2. validarSesionLocal — Purga tokens caducados al navegar
//      3.3. login — Autenticación contra /api/auth/login
//      3.4. logout — Cierre de sesión local
//   4. Retorno de la API pública del store
// ============================================================

// --- 1. Importaciones y constantes de almacenamiento ---
import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import api from '../api/axios';

const STORAGE_TOKEN_KEY = 'lamipredict_token';
const STORAGE_USER_KEY = 'lamipredict_user';

// --- 2. Utilidades de JWT y almacenamiento seguro ---

// 2.1. decodeJwtPayload — Decodificación Base64URL + UTF-8
function decodeJwtPayload(token) {
  try {
    if (typeof token !== 'string') return null;
    const partes = token.split('.');
    if (partes.length !== 3) return null;

    const base64 = partes[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const binario = atob(padded);
    const bytes = Uint8Array.from(binario, (caracter) => caracter.charCodeAt(0));

    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

// 2.2. estaTokenExpirado — Validación de formato y campo exp
function estaTokenExpirado(jwt) {
  const payload = decodeJwtPayload(jwt);
  if (!payload) return true;
  if (typeof payload.exp !== 'number') return false;
  return payload.exp * 1000 <= Date.now();
}

// 2.3. construirUsuarioDesdePayload — Perfil mínimo de respaldo
function construirUsuarioDesdePayload(payload, emailFallback = '') {
  if (!payload) return null;
  const email = String(payload.email || emailFallback || '').trim().toLowerCase();
  return {
    id_usuario: payload.id_usuario,
    email,
    rol: String(payload.rol || 'user').trim().toLowerCase(),
    nombre: payload.nombre || (email ? email.split('@')[0] : 'Usuario'),
  };
}

// 2.4. Helpers seguros de localStorage (leer / guardar / limpiar)
function leerTokenGuardado() {
  try {
    return localStorage.getItem(STORAGE_TOKEN_KEY) || null;
  } catch {
    return null;
  }
}

function leerUsuarioGuardado() {
  try {
    const raw = localStorage.getItem(STORAGE_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function guardarSesion(jwt, perfil) {
  try {
    localStorage.setItem(STORAGE_TOKEN_KEY, jwt);
    localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(perfil));
  } catch {
    // Mantiene la sesión activa en memoria aunque el navegador bloquee localStorage
  }
}

function limpiarStorage() {
  try {
    localStorage.removeItem(STORAGE_TOKEN_KEY);
    localStorage.removeItem(STORAGE_USER_KEY);
  } catch {
    // Ignora restricciones de almacenamiento del navegador
  }
}

// --- 3. Definición del store (useAuthStore) ---
export const useAuthStore = defineStore('auth', () => {
  // 3.1. Estado inicial saneado y propiedades computadas
  const tokenGuardado = leerTokenGuardado();
  const tokenValido =
    tokenGuardado && !estaTokenExpirado(tokenGuardado) ? tokenGuardado : null;

  if (tokenGuardado && !tokenValido) {
    limpiarStorage();
  }

  const token = ref(tokenValido);
  const user = ref(
    tokenValido
      ? leerUsuarioGuardado() || construirUsuarioDesdePayload(decodeJwtPayload(tokenValido))
      : null
  );

  const isAuthenticated = computed(
    () => Boolean(token.value) && !estaTokenExpirado(token.value)
  );
  const isAdmin = computed(
    () => String(user.value?.rol || '').trim().toLowerCase() === 'admin'
  );

  // 3.2. validarSesionLocal — Purga tokens caducados al navegar
  function validarSesionLocal() {
    if (!token.value) return false;
    if (estaTokenExpirado(token.value)) {
      logout();
      return false;
    }
    return true;
  }

  // 3.3. login — Autenticación contra /api/auth/login
  async function login(email, password) {
    const emailNormalizado = String(email || '').trim().toLowerCase();
    const { data } = await api.post('/auth/login', {
      email: emailNormalizado,
      password,
    });

    const receivedToken = data?.token || data?.accessToken || null;
    if (!receivedToken) {
      throw new Error('La respuesta del servidor no contiene un token JWT válido.');
    }

    const payload = decodeJwtPayload(receivedToken);
    if (!payload) {
      throw new Error('El token JWT recibido no tiene un formato válido.');
    }

    const perfilRaw =
      data?.usuario || data?.user || construirUsuarioDesdePayload(payload, emailNormalizado);

    const perfilNormalizado = {
      ...perfilRaw,
      rol: String(perfilRaw?.rol || payload?.rol || 'user').trim().toLowerCase(),
    };

    token.value = receivedToken;
    user.value = perfilNormalizado;
    guardarSesion(token.value, user.value);
  }

  // 3.4. logout — Cierre de sesión local
  function logout() {
    token.value = null;
    user.value = null;
    limpiarStorage();
  }

  // --- 4. Retorno de la API pública del store ---
  return {
    token,
    user,
    isAuthenticated,
    isAdmin,
    validarSesionLocal,
    login,
    logout,
  };
});