<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth.store';
import { useUiStore } from '../stores/ui.store';
import {
  Home,
  Cpu,
  Layers,
  ShieldAlert,
  Users,
  LogOut,
  Menu,
  X,
} from 'lucide-vue-next';

const router = useRouter();
const authStore = useAuthStore();
const uiStore = useUiStore();
const mobileMenuOpen = ref(false);

function handleLogout() {
  authStore.logout();
  uiStore.notify('Sesión cerrada correctamente', 'info');
  router.push('/login');
}
</script>

<template>
  <div class="layout-shell">
    <!-- Sidebar -->
    <aside class="sidebar" :class="{ open: mobileMenuOpen }">
      <div class="brand">
        <div class="brand-logo">L</div>
        <button class="mobile-close" @click="mobileMenuOpen = false" aria-label="Cerrar menú">
          <X :size="20" />
        </button>
      </div>

      <nav class="nav-list" aria-label="Navegación principal">
        <router-link to="/" class="nav-item" @click="mobileMenuOpen = false">
          <Home :size="19" :stroke-width="1.6" />
          <span>Home</span>
        </router-link>

        <router-link to="/trazabilidad" class="nav-item" @click="mobileMenuOpen = false">
          <Layers :size="19" :stroke-width="1.6" />
          <span>Trazabilidad</span>
        </router-link>

        <router-link to="/calidad" class="nav-item" @click="mobileMenuOpen = false">
          <ShieldAlert :size="19" :stroke-width="1.6" />
          <span>Calidad</span>
        </router-link>

        <router-link to="/maquinas" class="nav-item" @click="mobileMenuOpen = false">
          <Cpu :size="19" :stroke-width="1.6" />
          <span>Máquinas</span>
        </router-link>

        <router-link
          v-if="authStore.isAdmin"
          to="/usuarios"
          class="nav-item"
          @click="mobileMenuOpen = false"
        >
          <Users :size="19" :stroke-width="1.6" />
          <span>Usuarios</span>
        </router-link>
      </nav>

      <div class="sidebar-footer">
        <button class="nav-item logout-btn" @click="handleLogout">
          <LogOut :size="19" :stroke-width="1.6" />
          <span>Salir</span>
        </button>
      </div>
    </aside>

    <!-- Main area -->
    <div class="main-wrapper">
      <header class="topbar">
        <div class="topbar-left">
          <button class="mobile-toggle" @click="mobileMenuOpen = true" aria-label="Abrir menú">
            <Menu :size="20" />
          </button>
          <h1 class="topbar-title">
            <strong>LamiPredict</strong>
            <span class="sep">/</span>
            <span class="subtitle">Línea de Laminación</span>
          </h1>
        </div>

        <div class="topbar-right">
          <span class="badge" :class="authStore.isAdmin ? 'badge-admin' : 'badge-user'">
            {{ authStore.user?.nombre }} ({{ authStore.user?.rol }})
          </span>
          <div class="status-pill">
            <span class="dot"></span>
            <span>En línea</span>
          </div>
        </div>
      </header>

      <main class="content-area">
        <slot />
      </main>
    </div>
  </div>
</template>

<style scoped>
.layout-shell {
  display: flex;
  min-height: 100vh;
}

.sidebar {
  width: 96px;
  background: var(--bg-sidebar);
  border-right: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 1.1rem 0.5rem;
  flex-shrink: 0;
}

.brand {
  margin-bottom: 1.75rem;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
}

.brand-logo {
  width: 36px;
  height: 36px;
  border-radius: 8px;
  background: linear-gradient(135deg, #2dd4bf, #0f766e);
  color: #091514;
  font-weight: 800;
  font-size: 1.2rem;
  display: grid;
  place-items: center;
}

.nav-list {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  width: 100%;
  flex: 1;
}

.nav-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.3rem;
  padding: 0.65rem 0.25rem;
  border-radius: 8px;
  color: var(--text-muted);
  font-size: 0.72rem;
  font-weight: 500;
  border: none;
  background: transparent;
  cursor: pointer;
  width: 100%;
  transition: color 0.15s, background 0.15s;
}

.nav-item:hover,
.nav-item.router-link-active {
  color: var(--text-main);
  background: var(--bg-card);
}

.nav-item.router-link-active {
  color: var(--cyan);
}

.sidebar-footer {
  width: 100%;
  padding-top: 0.75rem;
  border-top: 1px solid var(--border);
}

.logout-btn:hover {
  color: #fca5a5;
}

.main-wrapper {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.topbar {
  height: 58px;
  border-bottom: 1px solid var(--border);
  background: var(--bg-sidebar);
  padding: 0 1.5rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.topbar-left, .topbar-right {
  display: flex;
  align-items: center;
  gap: 0.85rem;
}

.topbar-title {
  font-size: 0.95rem;
  font-weight: 400;
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.sep { color: #4b5563; }
.subtitle { color: var(--text-muted); }

.status-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 0.8rem;
  color: #d1d5db;
  background: var(--bg-card);
  border: 1px solid var(--border);
  padding: 0.3rem 0.7rem;
  border-radius: 999px;
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--success);
  box-shadow: 0 0 8px var(--success);
}

.content-area {
  flex: 1;
  padding: 1.5rem;
  max-width: 1440px;
  width: 100%;
  margin: 0 auto;
}

.mobile-toggle, .mobile-close {
  display: none;
  background: transparent;
  border: none;
  color: var(--text-main);
  cursor: pointer;
}

@media (max-width: 768px) {
  .sidebar {
    position: fixed;
    inset: 0 auto 0 0;
    width: 210px;
    z-index: 100;
    transform: translateX(-100%);
    transition: transform 0.2s ease;
    align-items: stretch;
    padding: 1rem;
  }
  .sidebar.open { transform: translateX(0); }
  .brand { justify-content: space-between; }
  .nav-item { flex-direction: row; gap: 0.75rem; font-size: 0.85rem; padding: 0.7rem 0.85rem; }
  .mobile-toggle, .mobile-close { display: inline-flex; }
  .subtitle, .sep { display: none; }
}
</style>