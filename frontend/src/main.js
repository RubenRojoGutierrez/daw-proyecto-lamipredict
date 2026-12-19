// ============================================================
// ARCHIVO: frontend/src/main.js
// FUNCIONALIDAD: Punto de entrada de la aplicación Vue 3. Crea
//   la instancia raíz, registra Pinia antes que Vue Router (para
//   que los guards accedan al store) y monta el árbol en #app.
//
// ÍNDICE:
//   1. Importaciones principales y estilos globales
//   2. Creación de la aplicación y registro de plugins
//   3. Montaje en el DOM
// ============================================================

// --- 1. Importaciones principales y estilos globales ---
import { createApp } from 'vue';
import { createPinia } from 'pinia';
import './style.css';
import App from './App.vue';
import router from './router';

// --- 2. Creación de la aplicación y registro de plugins ---
const app = createApp(App);

// Pinia debe registrarse antes que router para que router.beforeEach use useAuthStore()
app.use(createPinia());
app.use(router);

// --- 3. Montaje en el DOM ---
app.mount('#app');