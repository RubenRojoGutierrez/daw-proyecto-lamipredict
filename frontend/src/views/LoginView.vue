<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth.store';
import { useUiStore } from '../stores/ui.store';
import { Lock } from 'lucide-vue-next';

const router = useRouter();
const authStore = useAuthStore();
const uiStore = useUiStore();

const email = ref('');
const password = ref('');
const loading = ref(false);

async function handleSubmit() {
  if (!email.value || !password.value) return;
  loading.value = true;
  try {
    await authStore.login(email.value, password.value);
    uiStore.success(`Bienvenido, ${authStore.user?.nombre || 'Operario'}`);
    router.push('/');
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="login-page">
    <div class="login-card">
      <div class="login-header">
        <div class="logo-box">L</div>
        <div>
          <h1>LamiPredict</h1>
          <p>Telemetría y Trazabilidad · Línea de Laminación</p>
        </div>
      </div>

      <form @submit.prevent="handleSubmit" class="login-form">
        <div class="form-group">
          <label for="email" class="form-label">Correo corporativo</label>
          <input
            id="email"
            v-model.trim="email"
            type="email"
            class="form-input"
            placeholder="admin@cifpaviles.es"
            required
            autocomplete="email"
          />
        </div>

        <div class="form-group">
          <label for="password" class="form-label">Contraseña</label>
          <input
            id="password"
            v-model="password"
            type="password"
            class="form-input"
            placeholder="••••••••"
            required
            autocomplete="current-password"
          />
        </div>

        <button type="submit" class="btn btn-primary submit-btn" :disabled="loading">
          <span v-if="loading" class="spinner"></span>
          <Lock v-else :size="16" />
          <span>{{ loading ? 'Verificando credenciales...' : 'Iniciar sesión' }}</span>
        </button>
      </form>
    </div>
  </div>
</template>

<style scoped>
.login-page {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 1.5rem;
  background: radial-gradient(circle at top, #171d26 0%, #0f1115 65%);
}

.login-card {
  width: 100%;
  max-width: 400px;
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 2rem;
  box-shadow: 0 20px 45px rgba(0, 0, 0, 0.5);
}

.login-header {
  display: flex;
  align-items: center;
  gap: 0.9rem;
  margin-bottom: 1.75rem;
}

.logo-box {
  width: 42px;
  height: 42px;
  border-radius: 10px;
  background: linear-gradient(135deg, #2dd4bf, #0f766e);
  color: #091514;
  font-weight: 800;
  font-size: 1.35rem;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.login-header h1 {
  font-size: 1.25rem;
  font-weight: 700;
}

.login-header p {
  font-size: 0.78rem;
  color: var(--text-muted);
}

.login-form {
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

.submit-btn {
  margin-top: 0.4rem;
  padding: 0.72rem;
  width: 100%;
}
</style>