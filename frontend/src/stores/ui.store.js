import { defineStore } from 'pinia';
import { ref } from 'vue';

export const useUiStore = defineStore('ui', () => {
  const toasts = ref([]);
  const globalLoading = ref(false);

  function notify(message, type = 'info', duration = 4000) {
    const id = Date.now() + Math.random();
    toasts.value.push({ id, message, type });
    setTimeout(() => removeToast(id), duration);
  }

  function removeToast(id) {
    toasts.value = toasts.value.filter((t) => t.id !== id);
  }

  const success = (msg) => notify(msg, 'success');
  const error = (msg) => notify(msg, 'error', 6000);

  return { toasts, globalLoading, notify, removeToast, success, error };
});