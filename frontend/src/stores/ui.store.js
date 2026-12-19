// ============================================================
// ARCHIVO: frontend/src/stores/ui.store.js
// FUNCIONALIDAD: Store de Pinia para el estado global de interfaz
//   de LamiPredict (indicador globalLoading y pila de toasts).
//   Controla deduplicación, límite simultáneo, limpieza de
//   temporizadores y validación de tipos de notificación.
//
// ÍNDICE:
//   1. Importaciones y constantes de notificaciones
//   2. Definición del store (useUiStore)
//      2.1. Estado reactivo y registro interno de temporizadores
//      2.2. programarCierre — Gestión segura de setTimeout por ID
//      2.3. removeToast y clearToasts — Eliminación limpia
//      2.4. notify — Alta deduplicada y acotada a MAX_TOASTS
//      2.5. Atajos por severidad (success, error, warning, info)
//   3. Retorno de la API pública del store
// ============================================================

// --- 1. Importaciones y constantes de notificaciones ---
import { defineStore } from 'pinia';
import { ref } from 'vue';

const MAX_TOASTS = 4;
const DEFAULT_DURATION_MS = 4000;
const WARNING_DURATION_MS = 5000;
const ERROR_DURATION_MS = 6000;
const TIPOS_VALIDOS = ['info', 'success', 'warning', 'error'];

// --- 2. Definición del store (useUiStore) ---
export const useUiStore = defineStore('ui', () => {
  // 2.1. Estado reactivo y registro interno de temporizadores
  const toasts = ref([]);
  const globalLoading = ref(false);
  const timers = new Map();
  let nextToastId = 0;

  // 2.2. programarCierre — Gestión segura de setTimeout por ID
  function programarCierre(id, duration) {
    if (timers.has(id)) {
      clearTimeout(timers.get(id));
      timers.delete(id);
    }

    if (typeof duration === 'number' && Number.isFinite(duration) && duration > 0) {
      const timerId = setTimeout(() => removeToast(id), duration);
      timers.set(id, timerId);
    }
  }

  // 2.3. removeToast y clearToasts — Eliminación limpia
  function removeToast(id) {
    if (timers.has(id)) {
      clearTimeout(timers.get(id));
      timers.delete(id);
    }
    toasts.value = toasts.value.filter((t) => t.id !== id);
  }

  function clearToasts() {
    for (const timerId of timers.values()) {
      clearTimeout(timerId);
    }
    timers.clear();
    toasts.value = [];
  }

  // 2.4. notify — Alta deduplicada y acotada a MAX_TOASTS
  function notify(message, type = 'info', duration = DEFAULT_DURATION_MS) {
    const texto = String(message ?? '').trim();
    if (!texto) return null;

    const tipoNormalizado = TIPOS_VALIDOS.includes(type) ? type : 'info';

    // Si ya hay un aviso idéntico activo, renueva su duración sin duplicar tarjetas
    const existente = toasts.value.find(
      (t) => t.message === texto && t.type === tipoNormalizado
    );
    if (existente) {
      programarCierre(existente.id, duration);
      return existente.id;
    }

    while (toasts.value.length >= MAX_TOASTS) {
      removeToast(toasts.value[0].id);
    }

    nextToastId += 1;
    const id = nextToastId;
    toasts.value.push({ id, message: texto, type: tipoNormalizado });
    programarCierre(id, duration);
    return id;
  }

  // 2.5. Atajos por severidad (success, error, warning, info)
  const success = (msg, duration = DEFAULT_DURATION_MS) => notify(msg, 'success', duration);
  const error = (msg, duration = ERROR_DURATION_MS) => notify(msg, 'error', duration);
  const warning = (msg, duration = WARNING_DURATION_MS) => notify(msg, 'warning', duration);
  const info = (msg, duration = DEFAULT_DURATION_MS) => notify(msg, 'info', duration);

  // --- 3. Retorno de la API pública del store ---
  return {
    toasts,
    globalLoading,
    notify,
    removeToast,
    clearToasts,
    success,
    error,
    warning,
    info,
  };
});