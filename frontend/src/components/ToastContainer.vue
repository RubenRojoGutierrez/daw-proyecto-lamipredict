<script setup>
import { useUiStore } from '../stores/ui.store';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-vue-next';

const uiStore = useUiStore();
</script>

<template>
  <div class="toast-stack" role="status" aria-live="polite">
    <div
      v-for="toast in uiStore.toasts"
      :key="toast.id"
      class="toast-item"
      :class="`toast-${toast.type}`"
    >
      <CheckCircle2 v-if="toast.type === 'success'" :size="18" />
      <AlertCircle v-else-if="toast.type === 'error'" :size="18" />
      <Info v-else :size="18" />
      <span class="toast-msg">{{ toast.message }}</span>
      <button class="toast-close" @click="uiStore.removeToast(toast.id)" aria-label="Cerrar aviso">
        <X :size="15" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.toast-stack {
  position: fixed;
  bottom: 1.25rem;
  right: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  z-index: 9999;
  max-width: 380px;
}

.toast-item {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  padding: 0.8rem 1rem;
  border-radius: 10px;
  background: #181c23;
  border: 1px solid #2a303c;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.45);
  font-size: 0.85rem;
}

.toast-success {
  border-color: rgba(16, 185, 129, 0.5);
  color: #6ee7b7;
}

.toast-error {
  border-color: rgba(239, 68, 68, 0.55);
  color: #fca5a5;
}

.toast-info {
  border-color: rgba(45, 212, 191, 0.45);
  color: #5eead4;
}

.toast-msg {
  flex: 1;
  color: #f3f4f6;
}

.toast-close {
  background: transparent;
  border: none;
  color: #9ca3af;
  cursor: pointer;
  display: flex;
}
</style>