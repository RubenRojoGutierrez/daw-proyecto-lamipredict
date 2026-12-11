<script setup>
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
const editandoId = ref(null);

const form = ref({
  nombre: '',
  seccion: '',
});

function extraerLista(payload) {
  if (Array.isArray(payload)) return payload;
  return payload?.data || payload?.maquinas || [];
}

async function cargarMaquinas() {
  loading.value = true;
  try {
    const { data } = await api.get('/maquinas');
    maquinas.value = extraerLista(data);
  } finally {
    loading.value = false;
  }
}

onMounted(cargarMaquinas);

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
  if (!form.value.nombre.trim() || !form.value.seccion.trim()) return;
  saving.value = true;
  try {
    const payload = {
      nombre: form.value.nombre.trim(),
      seccion: form.value.seccion.trim(),
    };

    if (editandoId.value) {
      await api.put(`/maquinas/${editandoId.value}`, payload);
      uiStore.success(`Equipo #${editandoId.value} actualizado`);
    } else {
      await api.post('/maquinas', payload);
      uiStore.success(`Equipo "${payload.nombre}" añadido a la línea`);
    }

    resetForm();
    await cargarMaquinas();
  } finally {
    saving.value = false;
  }
}

async function eliminarMaquina(maquina) {
  if (!confirm(`¿Eliminar el equipo "${maquina.nombre}"?`)) return;
  await api.delete(`/maquinas/${maquina.id_maquina}`);
  uiStore.success(`Equipo "${maquina.nombre}" eliminado`);
  await cargarMaquinas();
}
</script>

<template>
  <AppLayout>
    <div class="page-head">
      <div>
        <h2>Equipos de Línea Industrial</h2>
        <p class="muted">Catálogo de maquinaria y estaciones instrumentadas en laminación</p>
      </div>
    </div>

    <!-- Formulario CRUD exclusivo para Admin -->
    <section v-if="authStore.isAdmin" class="card admin-panel">
      <div class="card-head">
        <h3>
          <Cpu :size="17" class="icon-cyan" />
          {{ editandoId ? `Editando equipo #${editandoId}` : 'Dar de alta nuevo equipo' }}
        </h3>
        <div class="head-right">
          <span class="badge badge-admin">Solo Admin</span>
          <button v-if="editandoId" type="button" class="btn btn-sm" @click="resetForm">
            <X :size="14" />
            <span>Cancelar</span>
          </button>
        </div>
      </div>

      <form @submit.prevent="guardarMaquina" class="grid-form">
        <div class="form-group">
          <label class="form-label" for="maq_nombre">Nombre del Equipo</label>
          <input
            id="maq_nombre"
            v-model="form.nombre"
            type="text"
            class="form-input"
            placeholder="Ej. Horno de Precalentamiento"
            required
          />
        </div>

        <div class="form-group">
          <label class="form-label" for="maq_seccion">Sección de Línea</label>
          <input
            id="maq_seccion"
            v-model="form.seccion"
            type="text"
            class="form-input"
            placeholder="Ej. Laminado / Calandra"
            required
          />
        </div>

        <div class="form-actions">
          <button type="submit" class="btn btn-primary" :disabled="saving">
            <span v-if="saving" class="spinner"></span>
            <Check v-else-if="editandoId" :size="16" />
            <Plus v-else :size="16" />
            <span>{{ editandoId ? 'Guardar cambios' : 'Registrar equipo' }}</span>
          </button>
        </div>
      </form>
    </section>

    <!-- Listado de máquinas -->
    <section class="card">
      <div class="card-head">
        <h3>Máquinas Activas ({{ maquinas.length }})</h3>
      </div>

      <div v-if="loading" class="state-msg">
        <span class="spinner"></span>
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
              <td class="muted">#{{ m.id_maquina }}</td>
              <td><strong class="text-cyan">{{ m.nombre }}</strong></td>
              <td>{{ m.seccion }}</td>
              <td><span class="badge badge-leve">Operativa</span></td>
              <td v-if="authStore.isAdmin" class="actions-cell">
                <button
                  class="btn btn-sm"
                  title="Editar equipo"
                  @click="iniciarEdicion(m)"
                >
                  <Pencil :size="14" />
                </button>
                <button
                  class="btn btn-sm btn-danger"
                  title="Eliminar equipo"
                  @click="eliminarMaquina(m)"
                >
                  <Trash2 :size="14" />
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

.card-head h3 {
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

.grid-form {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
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
  padding: 0.38rem 0.55rem;
}

.state-msg {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
  padding: 2.5rem 1rem;
}
</style>