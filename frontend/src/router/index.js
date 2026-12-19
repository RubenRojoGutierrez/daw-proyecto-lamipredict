// ============================================================
// ARCHIVO: frontend/src/router/index.js
// FUNCIONALIDAD: Configura Vue Router en modo history para las
//   vistas de LamiPredict, aplica protección por autenticación y
//   rol admin (purgando sesiones caducadas) y actualiza el título
//   de la pestaña según la ruta activa.
//
// ÍNDICE:
//   1. Importaciones de Vue Router, store y vistas
//   2. Definición de rutas y metadatos de acceso
//      2.1. Ruta pública de invitados (/login)
//      2.2. Rutas autenticadas (operario y admin)
//      2.3. Rutas exclusivas de administración y comodín 404
//   3. Creación de la instancia del router
//   4. Guards globales de navegación
//      4.1. beforeEach — Validación de sesión local, auth y rol admin
//      4.2. afterEach — Sincronización de document.title
//   5. Exportación del módulo
// ============================================================

// --- 1. Importaciones de Vue Router, store y vistas ---
import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '../stores/auth.store';
import LoginView from '../views/LoginView.vue';
import DashboardView from '../views/DashboardView.vue';
import TrazabilidadView from '../views/TrazabilidadView.vue';
import CalidadView from '../views/CalidadView.vue';
import MaquinasView from '../views/MaquinasView.vue';
import UsuariosView from '../views/UsuariosView.vue';

// --- 2. Definición de rutas y metadatos de acceso ---
const routes = [
  // 2.1. Ruta pública de invitados (/login)
  {
    path: '/login',
    name: 'login',
    component: LoginView,
    meta: { guestOnly: true, title: 'Iniciar sesión' },
  },

  // 2.2. Rutas autenticadas (operario y admin)
  {
    path: '/',
    name: 'dashboard',
    component: DashboardView,
    meta: { requiresAuth: true, title: 'Dashboard' },
  },
  {
    path: '/trazabilidad',
    name: 'trazabilidad',
    component: TrazabilidadView,
    meta: { requiresAuth: true, title: 'Trazabilidad' },
  },
  {
    path: '/calidad',
    name: 'calidad',
    component: CalidadView,
    meta: { requiresAuth: true, title: 'Calidad' },
  },
  {
    path: '/maquinas',
    name: 'maquinas',
    component: MaquinasView,
    meta: { requiresAuth: true, title: 'Máquinas' },
  },

  // 2.3. Rutas exclusivas de administración y comodín 404
  {
    path: '/usuarios',
    name: 'usuarios',
    component: UsuariosView,
    meta: { requiresAuth: true, requiresAdmin: true, title: 'Usuarios' },
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/',
  },
];

// --- 3. Creación de la instancia del router ---
const router = createRouter({
  history: createWebHistory(),
  routes,
});

// --- 4. Guards globales de navegación ---

// 4.1. beforeEach — Validación de sesión local, auth y rol admin
router.beforeEach((to) => {
  const authStore = useAuthStore();
  // Si el token guardado ya caducó, limpia localStorage antes de decidir el acceso
  const sesionValida = authStore.validarSesionLocal();

  if (to.meta.requiresAuth && !sesionValida) {
    return '/login';
  }
  if (to.meta.guestOnly && sesionValida) {
    return '/';
  }
  if (to.meta.requiresAdmin && !authStore.isAdmin) {
    return '/';
  }
});

// 4.2. afterEach — Sincronización de document.title
router.afterEach((to) => {
  const titulo = to.meta?.title;
  document.title = titulo ? `${titulo} | LamiPredict` : 'LamiPredict';
});

// --- 5. Exportación del módulo ---
export default router;