<!-- ============================================================
  ARCHIVO: frontend/src/views/LoginView.vue
  FUNCIONALIDAD: Pantalla de autenticación de LamiPredict. Valida
    credenciales básicas en cliente, gestiona el login JWT vía
    auth.store.js, ofrece visibilidad de contraseña y muestra
    aviso de arranque en frío si la API tarda más de 3,5 segundos.

  ÍNDICE:
    1. Script setup
       1.1. Importaciones, stores y estado reactivo
       1.2. Gestión de temporizador de arranque en frío
       1.3. Envío del formulario (handleSubmit) y ciclo de vida
    2. Plantilla
       2.1. Cabecera con logotipo y título h1
       2.2. Aviso inline de error y formulario de acceso
       2.3. Botón de envío y nota de arranque en frío
    3. Estilos con ámbito local (scoped)
       3.1. Fondo centrado y tarjeta principal
       3.2. Cabecera y logotipo
       3.3. Formulario, campo contraseña con toggle y alertas
============================================================ -->

<!-- --- 1. Script setup --- -->
<script setup>
// 1.1. Importaciones, stores y estado reactivo
import { ref, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth.store';
import { useUiStore } from '../stores/ui.store';
import { Lock, Eye, EyeOff } from 'lucide-vue-next';

const router = useRouter();
const authStore = useAuthStore();
const uiStore = useUiStore();

const email = ref('');
const password = ref('');
const mostrarPassword = ref(false);
const loading = ref(false);
const errorMsg = ref('');
const avisoArranqueLento = ref(false);
let coldStartTimer = null;

// 1.2. Gestión de temporizador de arranque en frío
function limpiarTemporizadorArranque() {
  if (coldStartTimer) {
    clearTimeout(coldStartTimer);
    coldStartTimer = null;
  }
  avisoArranqueLento.value = false;
}

// 1.3. Envío del formulario (handleSubmit) y ciclo de vida
async function handleSubmit() {
  if (loading.value) return;

  const emailLimpio = email.value.trim().toLowerCase();
  if (!emailLimpio || !password.value) {
    errorMsg.value = 'Introduce tu correo corporativo y contraseña.';
    return;
  }

  loading.value = true;
  errorMsg.value = '';
  limpiarTemporizadorArranque();

  // Si el servidor gratuito en Render está dormido, informa tras 3,5 s
  coldStartTimer = setTimeout(() => {
    avisoArranqueLento.value = true;
  }, 3500);

  try {
    await authStore.login(emailLimpio, password.value);
    uiStore.success(`Bienvenido, ${authStore.user?.nombre || 'Operario'}`);
    router.push('/');
  } catch (err) {
    // El interceptor de Axios ya lanza el toast; se mantiene el texto visible en la tarjeta
    errorMsg.value =
      err.response?.data?.detail ||
      'No se pudo iniciar sesión. Verifica tus credenciales o la conexión con el servidor.';
  } finally {
    loading.value = false;
    limpiarTemporizadorArranque();
  }
}

onUnmounted(limpiarTemporizadorArranque);
</script>

<!-- --- 2. Plantilla --- -->
<template>
  <div class="login-page">
    <div class="login-card">
      <!-- 2.1. Cabecera con logotipo y título h1 -->
      <div class="login-header">
        <div class="logo-box" aria-hidden="true">L</div>
        <div>
          <h1>LamiPredict</h1>
          <p>Telemetría y Trazabilidad · Línea de Laminación</p>
        </div>
      </div>

      <!-- 2.2. Aviso inline de error y formulario de acceso -->
      <p v-if="errorMsg" class="login-error" role="alert">
        {{ errorMsg }}
      </p>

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
          <div class="password-wrap">
            <input
              id="password"
              v-model="password"
              :type="mostrarPassword ? 'text' : 'password'"
              class="form-input password-input"
              placeholder="••••••••"
              required
              autocomplete="current-password"
            />
            <button
              type="button"
              class="toggle-pass-btn"
              :aria-label="mostrarPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'"
              @click="mostrarPassword = !mostrarPassword"
            >
              <EyeOff v-if="mostrarPassword" :size="16" aria-hidden="true" />
              <Eye v-else :size="16" aria-hidden="true" />
            </button>
          </div>
        </div>

        <!-- 2.3. Botón de envío y nota de arranque en frío -->
        <button type="submit" class="btn btn-primary submit-btn" :disabled="loading">
          <span v-if="loading" class="spinner" aria-hidden="true"></span>
          <Lock v-else :size="16" aria-hidden="true" />
          <span>{{ loading ? 'Verificando credenciales...' : 'Iniciar sesión' }}</span>
        </button>

        <p v-if="avisoArranqueLento" class="cold-start-note" role="status">
          El servidor puede estar despertando tras inactividad (~30–40 s). Espera un momento...
        </p>
      </form>
    </div>
  </div>
</template>

<!-- --- 3. Estilos con ámbito local (scoped) --- -->
<style scoped>
/* 3.1. Fondo centrado y tarjeta principal */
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

/* 3.2. Cabecera y logotipo */
.login-header {
  display: flex;
  align-items: center;
  gap: 0.9rem;
  margin-bottom: 1.5rem;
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

/* 3.3. Formulario, campo contraseña con toggle y alertas */
.login-error {
  margin-bottom: 1rem;
  padding: 0.65rem 0.85rem;
  border-radius: 8px;
  font-size: 0.82rem;
  color: #fca5a5;
  background: rgba(239, 68, 68, 0.12);
  border: 1px solid rgba(239, 68, 68, 0.35);
}

.login-form {
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

.password-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.password-input {
  width: 100%;
  padding-right: 2.6rem;
}

.toggle-pass-btn {
  position: absolute;
  right: 0.55rem;
  background: transparent;
  border: none;
  color: var(--text-muted);
  cursor: pointer;
  display: grid;
  place-items: center;
  padding: 0.3rem;
  border-radius: 6px;
}

.toggle-pass-btn:hover {
  color: var(--text-main);
}

.submit-btn {
  margin-top: 0.4rem;
  padding: 0.72rem;
  width: 100%;
}

.cold-start-note {
  font-size: 0.78rem;
  color: var(--text-muted);
  text-align: center;
}
</style>