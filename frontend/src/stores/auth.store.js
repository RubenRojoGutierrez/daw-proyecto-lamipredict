import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import api from '../api/axios';

function decodeJwtPayload(token) {
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(base64));
  } catch {
    return null;
  }
}

export const useAuthStore = defineStore('auth', () => {
  const token = ref(localStorage.getItem('lamipredict_token') || null);
  const user = ref(JSON.parse(localStorage.getItem('lamipredict_user') || 'null'));

  const isAuthenticated = computed(() => Boolean(token.value));
  const isAdmin = computed(() => user.value?.rol === 'admin');

  async function login(email, password) {
    const { data } = await api.post('/auth/login', { email, password });
    const receivedToken = data.token || data.accessToken;
    const payload = decodeJwtPayload(receivedToken);

    token.value = receivedToken;
    user.value = data.usuario || data.user || {
      id_usuario: payload?.id_usuario,
      email,
      rol: payload?.rol || 'user',
      nombre: payload?.nombre || email.split('@')[0],
    };

    localStorage.setItem('lamipredict_token', token.value);
    localStorage.setItem('lamipredict_user', JSON.stringify(user.value));
  }

  function logout() {
    token.value = null;
    user.value = null;
    localStorage.removeItem('lamipredict_token');
    localStorage.removeItem('lamipredict_user');
  }

  return { token, user, isAuthenticated, isAdmin, login, logout };
});