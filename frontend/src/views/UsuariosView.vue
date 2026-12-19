<!-- ============================================================
  ARCHIVO: frontend/src/views/UsuariosView.vue
  FUNCIONALIDAD: Panel administrativo RBAC de gestión de usuarios
    (/api/usuarios). Crea cuentas usando POST /usuarios (para que
    el rol "admin" no sea descartado por /auth/register), permite
    alternar roles con confirmación, protege la propia cuenta del
    admin y evita errores no capturados y envíos duplicados.

  ÍNDICE:
    1. Script setup
       1.1. Importaciones, stores y estado reactivo
       1.2. Carga inicial y utilidades de rol/propiedad
       1.3. Acciones CRUD (alta en /usuarios, cambio rol, borrado)
    2. Plantilla
       2.1. Cabecera de la vista
       2.2. Formulario de alta de usuario (POST /api/usuarios)
       2.3. Tabla de cuentas registradas y acciones RBAC
    3. Estilos con ámbito local (scoped)
       3.1. Cabecera, tarjetas y panel admin
       3.2. Formulario adaptable y toggle de contraseña
       3.3. Tabla responsiva, acciones y estados vacíos
============================================================ -->

<!-- --- 1. Script setup --- -->
<script setup>
// 1.1. Importaciones, stores y estado reactivo
import { ref, onMounted } from 'vue';
import api from '../api/axios';
import { useAuthStore } from '../stores/auth.store';
import { useUiStore } from '../stores/ui.store';
import AppLayout from '../components/AppLayout.vue';
import { Users, UserPlus, Shield, Trash2, Eye, EyeOff } from 'lucide-vue-next';

const authStore = useAuthStore();
const uiStore = useUiStore();

const usuarios = ref([]);
const loading = ref(true);
const saving = ref(false);
const cambiandoRolId = ref(null);
const eliminandoId = ref(null);
const mostrarPassword = ref(false);

const form = ref({
  nombre: '',
  email: '',
  password: '',
  rol: 'user',
});

// 1.2. Carga inicial y utilidades de rol/propiedad
function extraerLista(payload) {
  if (Array.isArray(payload)) return payload;
  return payload?.data || payload?.usuarios || [];
}

function normalizarRol(rol) {
  return String(rol || '').trim().toLowerCase() === 'admin' ? 'admin' : 'user';
}

function esUsuarioActual(usuario) {
  const emailUsuario = String(usuario.email || '').trim().toLowerCase();
  const emailActual = String(authStore.user?.email || '').trim().toLowerCase();
  return (
    usuario.id_usuario === authStore.user?.id_usuario ||
    (emailActual !== '' && emailUsuario === emailActual)
  );
}

async function cargarUsuarios() {
  loading.value = true;
  try {
    const { data } = await api.get('/usuarios');
    usuarios.value = extraerLista(data);
  } catch {
    // El interceptor de Axios muestra el error RFC 9457
  } finally {
    loading.value = false;
  }
}

onMounted(cargarUsuarios);

// 1.3. Acciones CRUD (alta en /usuarios, cambio rol, borrado)
async function crearUsuario() {
  if (saving.value) return;

  const nombre = form.value.nombre.trim();
  const email = form.value.email.trim().toLowerCase();
  const password = form.value.password;
  const rol = normalizarRol(form.value.rol);

  if (nombre.length < 2 || nombre.length > 100) {
    uiStore.warning('El nombre debe tener entre 2 y 100 caracteres.');
    return;
  }
  if (!email) {
    uiStore.warning('Introduce un correo corporativo válido.');
    return;
  }
  if (password.length < 6) {
    uiStore.warning('La contraseña inicial debe tener al menos 6 caracteres.');
    return;
  }

  saving.value = true;
  try {
    // Usa /usuarios (solo admin) para que el backend respete el rol seleccionado
    await api.post('/usuarios', {
      nombre,
      email,
      password,
      rol,
    });
    uiStore.success(`Usuario ${email} creado con rol ${rol}`);
    form.value = { nombre: '', email: '', password: '', rol: 'user' };
    mostrarPassword.value = false;
    await cargarUsuarios();
  } catch {
    // Mantiene el formulario relleno para corregir; Axios muestra el detalle RFC 9457
  } finally {
    saving.value = false;
  }
}

async function alternarRol(usuario) {
  if (esUsuarioActual(usuario) || cambiandoRolId.value === usuario.id_usuario) return;

  const rolActual = normalizarRol(usuario.rol);
  const nuevoRol = rolActual === 'admin' ? 'user' : 'admin';

  if (!confirm(`¿Cambiar el rol de ${usuario.nombre} (${usuario.email}) a "${nuevoRol}"?`)) {
    return;
  }

  cambiandoRolId.value = usuario.id_usuario;
  try {
    await api.put(`/usuarios/${usuario.id_usuario}`, { rol: nuevoRol });
    uiStore.success(`Rol de ${usuario.nombre} cambiado a ${nuevoRol}`);
    await cargarUsuarios();
  } catch {
    // El interceptor de Axios muestra el error RFC 9457
  } finally {
    cambiandoRolId.value = null;
  }
}

async function eliminarUsuario(usuario) {
  if (esUsuarioActual(usuario) || eliminandoId.value === usuario.id_usuario) return;
  if (!confirm(`¿Eliminar la cuenta de ${usuario.nombre} (${usuario.email})?`)) return;

  eliminandoId.value = usuario.id_usuario;
  try {
    await api.delete(`/usuarios/${usuario.id_usuario}`);
    uiStore.success(`Usuario ${usuario.email} eliminado`);
    await cargarUsuarios();
  } catch {
    // El interceptor de Axios muestra el error RFC 9457 (p. ej. 409 si tiene piezas asociadas)
  } finally {
    eliminandoId.value = null;
  }
}
</script>

<!-- --- 2. Plantilla --- -->
<template>
  <AppLayout>
    <!-- 2.1. Cabecera de la vista -->
    <div class="page-head">
      <div>
        <h1>Administración de Usuarios y Roles (RBAC)</h1>
        <p class="muted">Gestión de operarios autorizados y control de privilegios en planta</p>
      </div>
    </div>

    <!-- 2.2. Formulario de alta de usuario (POST /api/usuarios) -->
    <section class="card admin-panel">
      <div class="card-head">
        <h2><UserPlus :size="17" class="icon-cyan" aria-hidden="true" /> Registrar Nuevo Operario</h2>
        <span class="badge badge-admin">Zona Admin</span>
      </div>

      <form @submit.prevent="crearUsuario" class="grid-form">
        <div class="form-group">
          <label class="form-label" for="usr_nombre">Nombre completo</label>
          <input
            id="usr_nombre"
            v-model.trim="form.nombre"
            type="text"
            class="form-input"
            minlength="2"
            maxlength="100"
            placeholder="Laura Fernández"
            autocomplete="off"
            required
          />
        </div>

        <div class="form-group">
          <label class="form-label" for="usr_email">Correo corporativo</label>
          <input
            id="usr_email"
            v-model.trim="form.email"
            type="email"
            class="form-input"
            placeholder="operario@cifpaviles.es"
            autocomplete="off"
            required
          />
        </div>

        <div class="form-group">
          <label class="form-label" for="usr_pass">Contraseña inicial</label>
          <div class="password-wrap">
            <input
              id="usr_pass"
              v-model="form.password"
              :type="mostrarPassword ? 'text' : 'password'"
              class="form-input password-input"
              placeholder="Mínimo 6 caracteres"
              minlength="6"
              autocomplete="new-password"
              required
            />
            <button
              type="button"
              class="toggle-pass-btn"
              :aria-label="mostrarPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'"
              @click="mostrarPassword = !mostrarPassword"
            >
              <EyeOff v-if="mostrarPassword" :size="15" aria-hidden="true" />
              <Eye v-else :size="15" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label" for="usr_rol">Rol RBAC</label>
          <select id="usr_rol" v-model="form.rol" class="form-input">
            <option value="user">user (Operario)</option>
            <option value="admin">admin (Administrador)</option>
          </select>
        </div>

        <div class="form-actions">
          <button type="submit" class="btn btn-primary" :disabled="saving">
            <span v-if="saving" class="spinner" aria-hidden="true"></span>
            <UserPlus v-else :size="16" aria-hidden="true" />
            <span>Crear cuenta</span>
          </button>
        </div>
      </form>
    </section>

    <!-- 2.3. Tabla de cuentas registradas y acciones RBAC -->
    <section class="card">
      <div class="card-head">
        <h2><Users :size="17" class="muted" aria-hidden="true" /> Cuentas Registradas ({{ usuarios.length }})</h2>
      </div>

      <div v-if="loading" class="state-msg" role="status">
        <span class="spinner" aria-hidden="true"></span>
        <span>Cargando usuarios...</span>
      </div>

      <div v-else-if="usuarios.length" class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Nombre</th>
              <th>Email</th>
              <th>Rol</th>
              <th class="text-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="u in usuarios" :key="u.id_usuario">
              <td class="muted cell-nowrap">#{{ u.id_usuario }}</td>
              <td>
                <strong>{{ u.nombre }}</strong>
                <span v-if="esUsuarioActual(u)" class="self-tag"> (Tú)</span>
              </td>
              <td>{{ u.email }}</td>
              <td class="cell-nowrap">
                <span class="badge" :class="normalizarRol(u.rol) === 'admin' ? 'badge-admin' : 'badge-user'">
                  {{ normalizarRol(u.rol) }}
                </span>
              </td>
              <td class="actions-cell">
                <button
                  type="button"
                  class="btn btn-sm"
                  :disabled="esUsuarioActual(u) || cambiandoRolId === u.id_usuario"
                  :title="esUsuarioActual(u) ? 'No puedes modificar tu propio rol' : 'Cambiar rol user/admin'"
                  @click="alternarRol(u)"
                >
                  <span v-if="cambiandoRolId === u.id_usuario" class="spinner spinner-xs" aria-hidden="true"></span>
                  <Shield v-else :size="14" aria-hidden="true" />
                  <span>{{ normalizarRol(u.rol) === 'admin' ? 'Pasar a user' : 'Hacer admin' }}</span>
                </button>
                <button
                  type="button"
                  class="btn btn-sm btn-danger"
                  :disabled="esUsuarioActual(u) || eliminandoId === u.id_usuario"
                  :title="esUsuarioActual(u) ? 'No puedes eliminar tu propia cuenta' : 'Eliminar usuario'"
                  :aria-label="`Eliminar usuario ${u.email}`"
                  @click="eliminarUsuario(u)"
                >
                  <span v-if="eliminandoId === u.id_usuario" class="spinner spinner-xs" aria-hidden="true"></span>
                  <Trash2 v-else :size="14" aria-hidden="true" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <p v-else class="state-msg muted">No hay usuarios registrados.</p>
    </section>
  </AppLayout>
</template>

<!-- --- 3. Estilos con ámbito local (scoped) --- -->
<style scoped>
/* 3.1. Cabecera, tarjetas y panel admin */
.page-head {
  margin-bottom: 1.25rem;
}

.page-head h1 {
  font-size: 1.3rem;
  font-weight: 700;
}

.muted {
  color: var(--text-muted);
  font-size: 0.84rem;
}

.icon-cyan { color: var(--cyan); }

.self-tag {
  font-size: 0.76rem;
  color: var(--cyan);
}

.card {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 1.25rem;
  margin-bottom: 1.25rem;
}

.admin-panel {
  border-color: rgba(45, 212, 191, 0.3);
}

.card-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;
  margin-bottom: 1rem;
}

.card-head h2 {
  font-size: 0.96rem;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 0.45rem;
}

/* 3.2. Formulario adaptable y toggle de contraseña */
.grid-form {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 185px), 1fr));
  gap: 0.9rem;
  align-items: end;
}

.password-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.password-input {
  width: 100%;
  padding-right: 2.4rem;
}

.toggle-pass-btn {
  position: absolute;
  right: 0.5rem;
  background: transparent;
  border: none;
  color: var(--text-muted);
  cursor: pointer;
  display: grid;
  place-items: center;
  padding: 0.25rem;
  border-radius: 6px;
}

.toggle-pass-btn:hover {
  color: var(--text-main);
}

.form-actions {
  display: flex;
  justify-content: flex-end;
}

/* 3.3. Tabla responsiva, acciones y estados vacíos */
.table-wrap {
  overflow-x: auto;
}

.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.86rem;
}

.data-table th {
  text-align: left;
  padding: 0.7rem 0.75rem;
  border-bottom: 1px solid var(--border);
  color: var(--text-muted);
  font-weight: 600;
  font-size: 0.78rem;
  text-transform: uppercase;
  white-space: nowrap;
}

.data-table td {
  padding: 0.75rem;
  border-bottom: 1px solid rgba(38, 44, 54, 0.65);
}

.data-table tbody tr:hover {
  background: rgba(255, 255, 255, 0.02);
}

.cell-nowrap {
  white-space: nowrap;
}

.text-right {
  text-align: right;
}

.actions-cell {
  display: flex;
  justify-content: flex-end;
  gap: 0.4rem;
  white-space: nowrap;
}

.btn-sm {
  padding: 0.38rem 0.65rem;
  font-size: 0.8rem;
}

.spinner-xs {
  width: 14px;
  height: 14px;
}

.state-msg {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
  padding: 2.5rem 1rem;
}
</style>