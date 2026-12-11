<script setup>
import { ref, onMounted } from 'vue';
import api from '../api/axios';
import { useAuthStore } from '../stores/auth.store';
import { useUiStore } from '../stores/ui.store';
import AppLayout from '../components/AppLayout.vue';
import { Users, UserPlus, Shield, Trash2 } from 'lucide-vue-next';

const authStore = useAuthStore();
const uiStore = useUiStore();

const usuarios = ref([]);
const loading = ref(true);
const saving = ref(false);

const form = ref({
  nombre: '',
  email: '',
  password: '',
  rol: 'user',
});

function extraerLista(payload) {
  if (Array.isArray(payload)) return payload;
  return payload?.data || payload?.usuarios || [];
}

async function cargarUsuarios() {
  loading.value = true;
  try {
    const { data } = await api.get('/usuarios');
    usuarios.value = extraerLista(data);
  } finally {
    loading.value = false;
  }
}

onMounted(cargarUsuarios);

async function crearUsuario() {
  if (!form.value.nombre.trim() || !form.value.email.trim() || !form.value.password) return;
  saving.value = true;
  try {
    await api.post('/auth/register', {
      nombre: form.value.nombre.trim(),
      email: form.value.email.trim(),
      password: form.value.password,
      rol: form.value.rol,
    });
    uiStore.success(`Usuario ${form.value.email} creado correctamente`);
    form.value = { nombre: '', email: '', password: '', rol: 'user' };
    await cargarUsuarios();
  } finally {
    saving.value = false;
  }
}

async function alternarRol(usuario) {
  const nuevoRol = usuario.rol === 'admin' ? 'user' : 'admin';
  await api.put(`/usuarios/${usuario.id_usuario}`, {
    nombre: usuario.nombre,
    email: usuario.email,
    rol: nuevoRol,
  });
  uiStore.success(`Rol de ${usuario.nombre} cambiado a ${nuevoRol}`);
  await cargarUsuarios();
}

async function eliminarUsuario(usuario) {
  if (!confirm(`¿Eliminar la cuenta de ${usuario.nombre} (${usuario.email})?`)) return;
  await api.delete(`/usuarios/${usuario.id_usuario}`);
  uiStore.success(`Usuario ${usuario.email} eliminado`);
  await cargarUsuarios();
}

function esUsuarioActual(usuario) {
  return (
    usuario.id_usuario === authStore.user?.id_usuario ||
    usuario.email === authStore.user?.email
  );
}
</script>

<template>
  <AppLayout>
    <div class="page-head">
      <div>
        <h2>Administración de Usuarios y Roles (RBAC)</h2>
        <p class="muted">Gestión de operarios autorizados y control de privilegios en planta</p>
      </div>
    </div>

    <!-- Alta rápida de usuario -->
    <section class="card admin-panel">
      <div class="card-head">
        <h3><UserPlus :size="17" class="icon-cyan" /> Registrar Nuevo Operario</h3>
        <span class="badge badge-admin">Zona Admin</span>
      </div>

      <form @submit.prevent="crearUsuario" class="grid-form">
        <div class="form-group">
          <label class="form-label" for="usr_nombre">Nombre completo</label>
          <input
            id="usr_nombre"
            v-model="form.nombre"
            type="text"
            class="form-input"
            placeholder="Laura Fernández"
            required
          />
        </div>

        <div class="form-group">
          <label class="form-label" for="usr_email">Correo corporativo</label>
          <input
            id="usr_email"
            v-model="form.email"
            type="email"
            class="form-input"
            placeholder="operario@cifpaviles.es"
            required
          />
        </div>

        <div class="form-group">
          <label class="form-label" for="usr_pass">Contraseña inicial</label>
          <input
            id="usr_pass"
            v-model="form.password"
            type="password"
            class="form-input"
            placeholder="Mínimo 6 caracteres"
            minlength="6"
            required
          />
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
            <span v-if="saving" class="spinner"></span>
            <UserPlus v-else :size="16" />
            <span>Crear cuenta</span>
          </button>
        </div>
      </form>
    </section>

    <!-- Tabla de usuarios -->
    <section class="card">
      <div class="card-head">
        <h3><Users :size="17" class="muted" /> Cuentas Registradas ({{ usuarios.length }})</h3>
      </div>

      <div v-if="loading" class="state-msg">
        <span class="spinner"></span>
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
              <td class="muted">#{{ u.id_usuario }}</td>
              <td>
                <strong>{{ u.nombre }}</strong>
                <span v-if="esUsuarioActual(u)" class="self-tag"> (Tú)</span>
              </td>
              <td>{{ u.email }}</td>
              <td>
                <span class="badge" :class="u.rol === 'admin' ? 'badge-admin' : 'badge-user'">
                  {{ u.rol }}
                </span>
              </td>
              <td class="actions-cell">
                <button
                  class="btn btn-sm"
                  :disabled="esUsuarioActual(u)"
                  :title="esUsuarioActual(u) ? 'No puedes modificar tu propio rol' : 'Cambiar rol user/admin'"
                  @click="alternarRol(u)"
                >
                  <Shield :size="14" />
                  <span>{{ u.rol === 'admin' ? 'Pasar a user' : 'Hacer admin' }}</span>
                </button>
                <button
                  class="btn btn-sm btn-danger"
                  :disabled="esUsuarioActual(u)"
                  :title="esUsuarioActual(u) ? 'No puedes eliminar tu propia cuenta' : 'Eliminar usuario'"
                  @click="eliminarUsuario(u)"
                >
                  <Trash2 :size="14" />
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

<style scoped>
.page-head {
  margin-bottom: 1.25rem;
}

.page-head h2 {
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
  margin-bottom: 1rem;
}

.card-head h3 {
  font-size: 0.96rem;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 0.45rem;
}

.grid-form {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(185px, 1fr));
  gap: 0.9rem;
  align-items: end;
}

.form-actions {
  display: flex;
  justify-content: flex-end;
}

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
}

.data-table td {
  padding: 0.75rem;
  border-bottom: 1px solid rgba(38, 44, 54, 0.65);
}

.text-right { text-align: right; }
.actions-cell {
  display: flex;
  justify-content: flex-end;
  gap: 0.4rem;
}

.btn-sm {
  padding: 0.38rem 0.65rem;
  font-size: 0.8rem;
}

.state-msg {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
  padding: 2.5rem 1rem;
}
</style>