<!-- ============================================================
  ARCHIVO: frontend/src/App.vue
  FUNCIONALIDAD: Componente raíz de la SPA LamiPredict. Renderiza
    la vista activa mediante Vue Router y mantiene montado el
    contenedor global de notificaciones toast.

  ÍNDICE:
    1. Script setup — Importación de componentes globales
    2. Plantilla — Vista enrutada y contenedor de toasts
============================================================ -->

<!-- --- 1. Script setup — Importación de componentes globales --- -->
<script setup>
import ToastContainer from './components/ToastContainer.vue';
</script>

<!-- --- 2. Plantilla — Vista enrutada y contenedor de toasts --- -->
<template>
  <router-view />
  <ToastContainer />
</template>