<!-- ============================================================
  ARCHIVO: frontend/src/components/AppLayout.vue
    (Si lo tienes en frontend/src/layouts/, mantén esa ruta)
  FUNCIONALIDAD: Estructura principal autenticada de LamiPredict
    con menú lateral fijo/desplegable (RBAC para Usuarios),
    cabecera superior con perfil activo e indicador de conexión
    del navegador, y cierre de menú accesible en móvil.

  ÍNDICE:
    1. Script setup
       1.1. Importaciones y stores
       1.2. Estado reactivo (menú móvil y red del navegador)
       1.3. Helpers de navegación activa y cierre de sesión
       1.4. Eventos globales (Escape, online/offline) y watchers
    2. Plantilla
       2.1. Fondo clicable para menú móvil (backdrop)
       2.2. Barra lateral de navegación (con filtro admin)
       2.3. Cabecera superior (título, perfil y estado de red)
       2.4. Área principal de contenido (<slot />)
    3. Estilos con ámbito local (scoped)
       3.1. Contenedor principal y sidebar sticky
       3.2. Logotipo, enlaces activos y pie de cierre de sesión
       3.3. Cabecera superior, badge truncable y píldora de estado
       3.4. Controles móviles y media queries (<= 768px / <= 560px)
============================================================ -->

<!-- --- 1. Script setup --- -->
<script setup>
// 1.1. Importaciones y stores
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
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

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const uiStore = useUiStore();

// 1.2. Estado reactivo (menú móvil y red del navegador)
const mobileMenuOpen = ref(false);
const isOnline = ref(typeof navigator !== 'undefined' ? navigator.onLine : true);

const etiquetaUsuario = computed(() => {
  const nombre = authStore.user?.nombre || 'Usuario';
  const rol = authStore.user?.rol || 'user';
  return `${nombre} (${rol})`;
});

// 1.3. Helpers de navegación activa y cierre de sesión
// Evita que "/" quede resaltado cuando la ruta activa es una subsección
function esRutaActiva(path) {
  if (path === '/') {
    return route.path === '/';
  }
  return route.path === path || route.path.startsWith(`${path}/`);
}

function cerrarMenuMovil() {
  mobileMenuOpen.value = false;
}

function handleLogout() {
  cerrarMenuMovil();
  authStore.logout();
  uiStore.clearToasts();
  uiStore.notify('Sesión cerrada correctamente', 'info');
  router.push('/login');
}

// 1.4. Eventos globales (Escape, online/offline) y watchers
function handleOnline() {
  isOnline.value = true;
}

function handleOffline() {
  isOnline.value = false;
}

function handleKeydown(event) {
  if (event.key === 'Escape' && mobileMenuOpen.value) {
    cerrarMenuMovil();
  }
}

watch(() => route.fullPath, cerrarMenuMovil);

onMounted(() => {
  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);
  window.addEventListener('keydown', handleKeydown);
});

onUnmounted(() => {
  window.removeEventListener('online', handleOnline);
  window.removeEventListener('offline', handleOffline);
  window.removeEventListener('keydown', handleKeydown);
});
</script>

<!-- --- 2. Plantilla --- -->
<template>
  <div class="layout-shell">
    <!-- 2.1. Fondo clicable para menú móvil (backdrop) -->
    <div
      v-if="mobileMenuOpen"
      class="sidebar-backdrop"
      aria-hidden="true"
      @click="cerrarMenuMovil"
    ></div>

    <!-- 2.2. Barra lateral de navegación (con filtro admin) -->
    <aside id="main-sidebar" class="sidebar" :class="{ open: mobileMenuOpen }">
      <div class="brand">
        <router-link
          to="/"
          class="brand-logo"
          aria-label="Ir al panel principal de LamiPredict"
          @click="cerrarMenuMovil"
        >
          L
        </router-link>
        <button
          type="button"
          class="mobile-close"
          aria-label="Cerrar menú"
          @click="cerrarMenuMovil"
        >
          <X :size="20" aria-hidden="true" />
        </button>
      </div>

      <nav class="nav-list" aria-label="Navegación principal">
        <router-link
          to="/"
          class="nav-item"
          :class="{ 'is-active': esRutaActiva('/') }"
          :aria-current="esRutaActiva('/') ? 'page' : undefined"
          @click="cerrarMenuMovil"
        >
          <Home :size="19" :stroke-width="1.6" aria-hidden="true" />
          <span>Home</span>
        </router-link>

        <router-link
          to="/trazabilidad"
          class="nav-item"
          :class="{ 'is-active': esRutaActiva('/trazabilidad') }"
          :aria-current="esRutaActiva('/trazabilidad') ? 'page' : undefined"
          @click="cerrarMenuMovil"
        >
          <Layers :size="19" :stroke-width="1.6" aria-hidden="true" />
          <span>Trazabilidad</span>
        </router-link>

        <router-link
          to="/calidad"
          class="nav-item"
          :class="{ 'is-active': esRutaActiva('/calidad') }"
          :aria-current="esRutaActiva('/calidad') ? 'page' : undefined"
          @click="cerrarMenuMovil"
        >
          <ShieldAlert :size="19" :stroke-width="1.6" aria-hidden="true" />
          <span>Calidad</span>
        </router-link>

        <router-link
          to="/maquinas"
          class="nav-item"
          :class="{ 'is-active': esRutaActiva('/maquinas') }"
          :aria-current="esRutaActiva('/maquinas') ? 'page' : undefined"
          @click="cerrarMenuMovil"
        >
          <Cpu :size="19" :stroke-width="1.6" aria-hidden="true" />
          <span>Máquinas</span>
        </router-link>

        <router-link
          v-if="authStore.isAdmin"
          to="/usuarios"
          class="nav-item"
          :class="{ 'is-active': esRutaActiva('/usuarios') }"
          :aria-current="esRutaActiva('/usuarios') ? 'page' : undefined"
          @click="cerrarMenuMovil"
        >
          <Users :size="19" :stroke-width="1.6" aria-hidden="true" />
          <span>Usuarios</span>
        </router-link>
      </nav>

      <div class="sidebar-footer">
        <button type="button" class="nav-item logout-btn" @click="handleLogout">
          <LogOut :size="19" :stroke-width="1.6" aria-hidden="true" />
          <span>Salir</span>
        </button>
      </div>
    </aside>

    <!-- 2.3. Cabecera superior (título, perfil y estado de red) -->
    <div class="main-wrapper">
      <header class="topbar">
        <div class="topbar-left">
          <button
            type="button"
            class="mobile-toggle"
            aria-label="Abrir menú"
            aria-controls="main-sidebar"
            :aria-expanded="mobileMenuOpen"
            @click="mobileMenuOpen = true"
          >
            <Menu :size="20" aria-hidden="true" />
          </button>
          <div class="topbar-title">
            <strong>LamiPredict</strong>
            <span class="sep" aria-hidden="true">/</span>
            <span class="subtitle">Línea de Laminación</span>
          </div>
        </div>

        <div class="topbar-right">
          <span
            class="badge user-badge"
            :class="authStore.isAdmin ? 'badge-admin' : 'badge-user'"
            :title="etiquetaUsuario"
          >
            {{ etiquetaUsuario }}
          </span>
          <div
            class="status-pill"
            :title="isOnline ? 'Conexión de red del navegador activa' : 'Sin conexión de red en el navegador'"
          >
            <span class="dot" :class="{ 'dot-offline': !isOnline }" aria-hidden="true"></span>
            <span class="status-text">{{ isOnline ? 'En línea' : 'Sin conexión' }}</span>
          </div>
        </div>
      </header>

      <!-- 2.4. Área principal de contenido (<slot />) -->
      <main class="content-area">
        <slot />
      </main>
    </div>
  </div>
</template>

<!-- --- 3. Estilos con ámbito local (scoped) --- -->
<style scoped>
/* 3.1. Contenedor principal y sidebar sticky */
.layout-shell {
  display: flex;
  min-height: 100vh;
}

.sidebar-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.55);
  z-index: 90;
}

.sidebar {
  position: sticky;
  top: 0;
  height: 100vh;
  overflow-y: auto;
  width: 96px;
  background: var(--bg-sidebar);
  border-right: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 1.1rem 0.5rem;
  flex-shrink: 0;
}

/* 3.2. Logotipo, enlaces activos y pie de cierre de sesión */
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
  flex-shrink: 0;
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
.nav-item.is-active {
  color: var(--text-main);
  background: var(--bg-card);
}

.nav-item.is-active {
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

/* 3.3. Cabecera superior, badge truncable y píldora de estado */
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

.topbar-left,
.topbar-right {
  display: flex;
  align-items: center;
  gap: 0.85rem;
  min-width: 0;
}

.topbar-title {
  font-size: 0.95rem;
  font-weight: 400;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  white-space: nowrap;
}

.sep {
  color: #4b5563;
}

.subtitle {
  color: var(--text-muted);
}

.user-badge {
  max-width: 240px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  display: inline-block;
}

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
  white-space: nowrap;
  flex-shrink: 0;
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--success);
  box-shadow: 0 0 8px var(--success);
  flex-shrink: 0;
}

.dot-offline {
  background: var(--danger);
  box-shadow: 0 0 8px var(--danger);
}

.content-area {
  flex: 1;
  padding: 1.5rem;
  max-width: 1440px;
  width: 100%;
  margin: 0 auto;
}

/* 3.4. Controles móviles y media queries (<= 768px / <= 560px) */
.mobile-toggle,
.mobile-close {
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
    height: 100vh;
    width: 220px;
    z-index: 100;
    transform: translateX(-100%);
    visibility: hidden;
    transition: transform 0.2s ease, visibility 0.2s ease;
    align-items: stretch;
    padding: 1rem;
  }

  .sidebar.open {
    transform: translateX(0);
    visibility: visible;
  }

  .brand {
    justify-content: space-between;
  }

  .nav-item {
    flex-direction: row;
    gap: 0.75rem;
    font-size: 0.85rem;
    padding: 0.7rem 0.85rem;
  }

  .mobile-toggle,
  .mobile-close {
    display: inline-flex;
  }

  .topbar {
    padding: 0 1rem;
  }

  .content-area {
    padding: 1rem;
  }

  .subtitle,
  .sep {
    display: none;
  }

  .user-badge {
    max-width: 150px;
  }
}

@media (max-width: 560px) {
  .status-text {
    display: none;
  }

  .status-pill {
    padding: 0.45rem;
  }
}
</style>