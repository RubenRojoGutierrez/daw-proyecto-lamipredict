<!-- ============================================================
  ARCHIVO: frontend/src/views/MaquinasView.vue
  FUNCIONALIDAD: Vista CRUD del catálogo de maquinaria industrial
    (/api/maquinas). Permite consulta a cualquier usuario con
    sesión y reserva altas, ediciones y bajas al rol "admin",
    alineando validaciones con maquina.controller.js y evitando
    promesas sin capturar o envíos duplicados.

  ÍNDICE:
    1. Script setup
       1.1. Importaciones, stores y estado reactivo
       1.2. Carga inicial y helper de lista
       1.3. Gestión del formulario (reset, edición y guardado validado)
       1.4. Eliminación segura (con limpieza si estaba en edición)
    2. Plantilla
       2.1. Cabecera de la vista
       2.2. Formulario CRUD (solo admin)
       2.3. Tabla de máquinas activas
    3. Estilos con ámbito local (scoped)
       3.1. Cabecera, tarjetas y panel admin
       3.2. Formulario adaptable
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
import { Cpu, Plus, Pencil, Trash2, Check, X } from 'lucide-vue-next';

const authStore = useAuthStore();
const uiStore = useUiStore();

const maquinas = ref([]);
const loading = ref(true);
const saving = ref(false);
const eliminandoId = ref(null);
const editandoId = ref(null);

const form = ref({
  nombre: '',
  seccion: '',
});

// 1.2. Carga inicial y helper de lista
function extraerLista(payload) {
  if (Array.isArray(payload)) return payload;
  return payload?.data || payload?.maquinas || [];
}

async function cargarMaquinas() {
  loading.value = true;
  try {
    const { data } = await api.get('/maquinas');
    maquinas.value = extraerLista(data);
  } catch {
    // El interceptor de Axios muestra el error RFC 9457
  } finally {
    loading.value = false;
  }
}

onMounted(cargarMaquinas);

// 1.3. Gestión del formulario (reset, edición y guardado validado)
function resetForm() {
  editandoId.value = null;
  form.value = { nombre: '', seccion: '' };
}

function iniciarEdicion(maquina) {
  editandoId.value = maquina.id_maquina;
  form.value = {
    nombre: maquina.nombre,
    seccion: maquina.seccion,
  };
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function guardarMaquina() {
  if (saving.value) return;

  const nombre = form.value.nombre.trim();
  const seccion = form.value.seccion.trim();

  if (nombre.length < 2 || nombre.length > 100) {
    uiStore.warning('El nombre del equipo debe tener entre 2 y 100 caracteres.');
    return;
  }
  if (seccion.length < 2 || seccion.length > 100) {
    uiStore.warning('La sección debe tener entre 2 y 100 caracteres.');
    return;
  }

  saving.value = true;
  try {
    const payload = { nombre, seccion };

    if (editandoId.value) {
      await api.put(`/maquinas/${editandoId.value}`, payload);
      uiStore.success(`Equipo #${editandoId.value} actualizado`);
    } else {
      await api.post('/maquinas', payload);
      uiStore.success(`Equipo "${payload.nombre}" añadido a la línea`);
    }

    resetForm();
    await cargarMaquinas();
  } catch {
    // Mantiene el formulario relleno para corregir; Axios muestra el detalle RFC 9457
  } finally {
    saving.value = false;
  }
}

// 1.4. Eliminación segura (con limpieza si estaba en edición)
async function eliminarMaquina(maquina) {
  if (eliminandoId.value === maquina.id_maquina) return;
  if (!confirm(`¿Eliminar el equipo "${maquina.nombre}"?`)) return;

  eliminandoId.value = maquina.id_maquina;
  try {
    await api.delete(`/maquinas/${maquina.id_maquina}`);
    uiStore.success(`Equipo "${maquina.nombre}" eliminado`);

    if (editandoId.value === maquina.id_maquina) {
      resetForm();
    }

    await cargarMaquinas();
  } catch {
    // El interceptor de Axios muestra el error RFC 9457 (p. ej. 409 si tiene telemetría vinculada)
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
        <h1>Equipos de Línea Industrial</h1>
        <p class="muted">Catálogo de maquinaria y estaciones instrumentadas en laminación</p>
      </div>
    </div>

    <!-- 2.2. Formulario CRUD (solo admin) -->
    <section v-if="authStore.isAdmin" class="card admin-panel">
      <div class="card-head">
        <h2>
          <Cpu :size="17" class="icon-cyan" aria-hidden="true" />
          {{ editandoId ? `Editando equipo #${editandoId}` : 'Dar de alta nuevo equipo' }}
        </h2>
        <div class="head-right">
          <span class="badge badge-admin">Solo Admin</span>
          <button v-if="editandoId" type="button" class="btn btn-sm" @click="resetForm">
            <X :size="14" aria-hidden="true" />
            <span>Cancelar</span>
          </button>
        </div>
      </div>

      <form @submit.prevent="guardarMaquina" class="grid-form">
        <div class="form-group">
          <label class="form-label" for="maq_nombre">Nombre del Equipo</label>
          <input
            id="maq_nombre"
            v-model.trim="form.nombre"
            type="text"
            class="form-input"
            minlength="2"
            maxlength="100"
            placeholder="Ej. Horno de Precalentamiento"
            required
          />
        </div>

        <div class="form-group">
          <label class="form-label" for="maq_seccion">Sección de Línea</label>
          <input
            id="maq_seccion"
            v-model.trim="form.seccion"
            type="text"
            class="form-input"
            minlength="2"
            maxlength="100"
            placeholder="Ej. Laminado / Calandra"
            required
          />
        </div>

        <div class="form-actions">
          <button type="submit" class="btn btn-primary" :disabled="saving">
            <span v-if="saving" class="spinner" aria-hidden="true"></span>
            <Check v-else-if="editandoId" :size="16" aria-hidden="true" />
            <Plus v-else :size="16" aria-hidden="true" />
            <span>{{ editandoId ? 'Guardar cambios' : 'Registrar equipo' }}</span>
          </button>
        </div>
      </form>
    </section>

    <!-- 2.3. Tabla de máquinas activas -->
    <section class="card">
      <div class="card-head">
        <h2>Máquinas Activas ({{ maquinas.length }})</h2>
      </div>

      <div v-if="loading" class="state-msg" role="status">
        <span class="spinner" aria-hidden="true"></span>
        <span>Cargando equipos de línea...</span>
      </div>

      <div v-else-if="maquinas.length" class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Equipo</th>
              <th>Sección</th>
              <th>Estado</th>
              <th v-if="authStore.isAdmin" class="text-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="m in maquinas" :key="m.id_maquina">
              <td class="muted cell-nowrap">#{{ m.id_maquina }}</td>
              <td class="cell-nowrap"><strong class="text-cyan">{{ m.nombre }}</strong></td>
              <td>{{ m.seccion }}</td>
              <td class="cell-nowrap"><span class="badge badge-baja">Operativa</span></td>
              <td v-if="authStore.isAdmin" class="actions-cell">
                <button
                  type="button"
                  class="btn btn-sm"
                  title="Editar equipo"
                  :aria-label="`Editar equipo ${m.nombre}`"
                  @click="iniciarEdicion(m)"
                >
                  <Pencil :size="14" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  class="btn btn-sm btn-danger"
                  :disabled="eliminandoId === m.id_maquina"
                  title="Eliminar equipo"
                  :aria-label="`Eliminar equipo ${m.nombre}`"
                  @click="eliminarMaquina(m)"
                >
                  <span v-if="eliminandoId === m.id_maquina" class="spinner spinner-xs" aria-hidden="true"></span>
                  <Trash2 v-else :size="14" aria-hidden="true" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <p v-else class="state-msg muted">No hay máquinas registradas en la base de datos.</p>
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

.text-cyan { color: var(--cyan); }
.icon-cyan { color: var(--cyan); }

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
  margin-bottom: 1rem;
  flex-wrap: wrap;
}

.card-head h2 {
  font-size: 0.96rem;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 0.45rem;
}

.head-right {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

/* 3.2. Formulario adaptable */
.grid-form {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr));
  gap: 0.9rem;
  align-items: end;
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
  padding: 0.38rem 0.55rem;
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