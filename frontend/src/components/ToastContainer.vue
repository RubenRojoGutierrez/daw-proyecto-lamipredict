<!-- ============================================================
  ARCHIVO: frontend/src/components/ToastContainer.vue
  FUNCIONALIDAD: Renderiza la pila flotante de notificaciones
    toast alimentada por ui.store.js. Diferencia roles ARIA
    para errores y avisos normales, anima entrada/salida y se
    adapta a pantallas móviles estrechas.

  ÍNDICE:
    1. Script setup — Store e iconos de lucide-vue-next
    2. Plantilla — Lista animada de toasts con soporte ARIA
    3. Estilos con ámbito local (scoped)
       3.1. Contenedor fijo sin bloqueo de clics (.toast-stack)
       3.2. Tarjeta base, texto y botón de cierre
       3.3. Variantes por tipo (success, warning, error, info)
       3.4. Transiciones y respeto a prefers-reduced-motion
       3.5. Ajuste adaptable en móvil (<= 480px)
============================================================ -->

<!-- --- 1. Script setup — Store e iconos de lucide-vue-next --- -->
<script setup>
import { useUiStore } from '../stores/ui.store';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-vue-next';

const uiStore = useUiStore();
</script>

<!-- --- 2. Plantilla — Lista animada de toasts con soporte ARIA --- -->
<template>
  <TransitionGroup
    name="toast"
    tag="div"
    class="toast-stack"
    aria-relevant="additions text"
  >
    <div
      v-for="toast in uiStore.toasts"
      :key="toast.id"
      class="toast-item"
      :class="`toast-${toast.type}`"
      :role="toast.type === 'error' ? 'alert' : 'status'"
      :aria-live="toast.type === 'error' ? 'assertive' : 'polite'"
    >
      <CheckCircle2 v-if="toast.type === 'success'" :size="18" class="toast-icon" aria-hidden="true" />
      <AlertCircle
        v-else-if="toast.type === 'error' || toast.type === 'warning'"
        :size="18"
        class="toast-icon"
        aria-hidden="true"
      />
      <Info v-else :size="18" class="toast-icon" aria-hidden="true" />

      <span class="toast-msg">{{ toast.message }}</span>

      <button
        type="button"
        class="toast-close"
        @click="uiStore.removeToast(toast.id)"
        aria-label="Cerrar aviso"
      >
        <X :size="15" aria-hidden="true" />
      </button>
    </div>
  </TransitionGroup>
</template>

<!-- --- 3. Estilos con ámbito local (scoped) --- -->
<style scoped>
/* 3.1. Contenedor fijo sin bloqueo de clics (.toast-stack) */
.toast-stack {
  position: fixed;
  bottom: 1.25rem;
  right: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  z-index: 9999;
  max-width: 380px;
  pointer-events: none;
}

/* 3.2. Tarjeta base, texto y botón de cierre */
.toast-item {
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 0.65rem;
  padding: 0.8rem 1rem;
  border-radius: 10px;
  background: var(--bg-card);
  border: 1px solid #2a303c;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.45);
  font-size: 0.85rem;
}

.toast-icon {
  flex-shrink: 0;
}

.toast-msg {
  flex: 1;
  min-width: 0;
  color: var(--text-main);
  overflow-wrap: anywhere;
}

.toast-close {
  flex-shrink: 0;
  background: transparent;
  border: none;
  color: var(--text-muted);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0.2rem;
  border-radius: 6px;
  transition: color 0.15s, background 0.15s;
}

.toast-close:hover {
  color: var(--text-main);
  background: rgba(255, 255, 255, 0.08);
}

/* 3.3. Variantes por tipo (success, warning, error, info) */
.toast-success {
  border-color: rgba(16, 185, 129, 0.5);
  color: #6ee7b7;
}

.toast-warning {
  border-color: rgba(234, 179, 8, 0.5);
  color: #fde047;
}

.toast-error {
  border-color: rgba(239, 68, 68, 0.55);
  color: #fca5a5;
}

.toast-info {
  border-color: rgba(45, 212, 191, 0.45);
  color: #5eead4;
}

/* 3.4. Transiciones y respeto a prefers-reduced-motion */
.toast-enter-active,
.toast-leave-active,
.toast-move {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(10px);
}

@media (prefers-reduced-motion: reduce) {
  .toast-enter-active,
  .toast-leave-active,
  .toast-move {
    transition: none;
  }
}

/* 3.5. Ajuste adaptable en móvil (<= 480px) */
@media (max-width: 480px) {
  .toast-stack {
    left: 1rem;
    right: 1rem;
    bottom: 1rem;
    max-width: none;
  }
}
</style>