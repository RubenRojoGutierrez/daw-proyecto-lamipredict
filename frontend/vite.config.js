// ============================================================
// ARCHIVO: frontend/vite.config.js
// FUNCIONALIDAD: Configuración de Vite para el frontend Vue 3.
//   Activa el plugin oficial de Vue y mantiene @vitejs/devtools
//   exclusivamente en entorno de desarrollo (apply: 'serve').
//
// ÍNDICE:
//   1. Importaciones de Vite y plugin Vue
//   2. Exportación de la configuración
// ============================================================

// --- 1. Importaciones de Vite y plugin Vue ---
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

// --- 2. Exportación de la configuración ---
// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Mantiene devtools solo en servidor local de desarrollo (vite)
    apply: 'serve',
  },
  plugins: [vue()],
});