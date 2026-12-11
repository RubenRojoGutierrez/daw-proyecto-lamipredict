import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '../stores/auth.store';
import LoginView from '../views/LoginView.vue';
import DashboardView from '../views/DashboardView.vue';
import TrazabilidadView from '../views/TrazabilidadView.vue';
import CalidadView from '../views/CalidadView.vue';
import MaquinasView from '../views/MaquinasView.vue';
import UsuariosView from '../views/UsuariosView.vue';

const routes = [
  { path: '/login', name: 'login', component: LoginView, meta: { guestOnly: true } },
  { path: '/', name: 'dashboard', component: DashboardView, meta: { requiresAuth: true } },
  { path: '/trazabilidad', name: 'trazabilidad', component: TrazabilidadView, meta: { requiresAuth: true } },
  { path: '/calidad', name: 'calidad', component: CalidadView, meta: { requiresAuth: true } },
  { path: '/maquinas', name: 'maquinas', component: MaquinasView, meta: { requiresAuth: true } },
  { path: '/usuarios', name: 'usuarios', component: UsuariosView, meta: { requiresAuth: true, requiresAdmin: true } },
  { path: '/:pathMatch(.*)*', redirect: '/' },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
});

router.beforeEach((to) => {
  const authStore = useAuthStore();

  if (to.meta.requiresAuth && !authStore.isAuthenticated) {
    return '/login';
  }
  if (to.meta.guestOnly && authStore.isAuthenticated) {
    return '/';
  }
  if (to.meta.requiresAdmin && !authStore.isAdmin) {
    return '/';
  }
});

export default router;