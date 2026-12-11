<script setup>
import { ref, computed, onMounted } from 'vue';
import api from '../api/axios';
import { useAuthStore } from '../stores/auth.store';
import { useUiStore } from '../stores/ui.store';
import AppLayout from '../components/AppLayout.vue';
import { ShieldAlert, Plus, Trash2, Tag } from 'lucide-vue-next';

const authStore = useAuthStore();
const uiStore = useUiStore();

const registros = ref([]);
const piezas = ref([]);
const defectos = ref([]);
const loading = ref(true);
const saving = ref(false);
const savingDefecto = ref(false);
const filtroGravedad = ref('TODAS');

const formCalidad = ref({
  id_pieza: '',
  id_defecto: '',
  gravedad: 'Leve',
  observaciones: '',
});

const formDefecto = ref({
  nombre: '',
  descripcion: '',
});

function extraerLista(payload) {
  if (Array.isArray(payload)) return payload;
  return payload?.data || [];
}

async function cargarDatos() {
  loading.value = true;
  try {
    const [resCal, resPiezas, resDef] = await Promise.all([
      api.get('/calidad'),
      api.get('/piezas'),
      api.get('/defectos'),
    ]);
    registros.value = extraerLista(resCal.data);
    piezas.value = extraerLista(resPiezas.data);
    defectos.value = extraerLista(resDef.data);
  } finally {
    loading.value = false;
  }
}

onMounted(cargarDatos);

const registrosFiltrados = computed(() => {
  const lista = [...registros.value].reverse();
  if (filtroGravedad.value === 'TODAS') return lista;
  return lista.filter((r) => r.gravedad === filtroGravedad.value);
});

async function registrarIncidencia() {
  if (!formCalidad.value.id_pieza || !formCalidad.value.id_defecto) return;
  saving.value = true;
  try {
    await api.post('/calidad', {
      id_pieza: formCalidad.value.id_pieza,
      id_defecto: Number(formCalidad.value.id_defecto),
      gravedad: formCalidad.value.gravedad,
      observaciones: formCalidad.value.observaciones.trim() || null,
    });
    uiStore.success('Incidencia de calidad registrada');
    formCalidad.value = { id_pieza: '', id_defecto: '', gravedad: 'Leve', observaciones: '' };
    await cargarDatos();
  } finally {
    saving.value = false;
  }
}

async function crearTipoDefecto() {
  if (!formDefecto.value.nombre.trim()) return;
  savingDefecto.value = true;
  try {
    await api.post('/defectos', {
      nombre: formDefecto.value.nombre.trim(),
      descripcion: formDefecto.value.descripcion.trim() || null,
    });
    uiStore.success(`Tipo de defecto "${formDefecto.value.nombre}" añadido al catálogo`);
    formDefecto.value = { nombre: '', descripcion: '' };
    await cargarDatos();
  } finally {
    savingDefecto.value = false;
  }
}

async function eliminarRegistro(idRegistro) {
  if (!confirm(`¿Eliminar el parte de calidad #${idRegistro}?`)) return;
  await api.delete(`/calidad/${idRegistro}`);
  uiStore.success(`Parte #${idRegistro} eliminado`);
  await cargarDatos();
}

function badgeGravedad(gravedad) {
  const g = (gravedad || '').toLowerCase();
  if (g === 'rechazo') return 'badge-rechazo';
  if (g === 'grave') return 'badge-grave';
  return 'badge-leve';
}
</script>

<template>
  <AppLayout>
    <div class="page-head">
      <div>
        <h2>Control de Calidad (Relación N:M)</h2>
        <p class="muted">Asignación de defectos tipificados a volúmenes ensamblados</p>
      </div>
    </div>

    <!-- Formulario de parte de calidad -->
    <section class="card">
      <div class="card-head">
        <h3><ShieldAlert :size="17" class="icon-warn" /> Nuevo Parte de Inspección</h3>
      </div>

      <form @submit.prevent="registrarIncidencia" class="grid-form">
        <div class="form-group">
          <label class="form-label" for="sel_pieza">Pieza Inspeccionada</label>
          <select id="sel_pieza" v-model="formCalidad.id_pieza" class="form-input" required>
            <option value="" disabled>Selecciona una pieza...</option>
            <option v-for="p in piezas" :key="p.id_pieza" :value="p.id_pieza">
              {{ p.id_pieza }} (Prog. {{ p.programa_fabricacion }})
            </option>
          </select>
        </div>

        <div class="form-group">
          <label class="form-label" for="sel_defecto">Defecto Detectado</label>
          <select id="sel_defecto" v-model="formCalidad.id_defecto" class="form-input" required>
            <option value="" disabled>Selecciona tipo de defecto...</option>
            <option v-for="d in defectos" :key="d.id_defecto" :value="d.id_defecto">
              {{ d.nombre }}
            </option>
          </select>
        </div>

        <div class="form-group">
          <label class="form-label" for="sel_gravedad">Gravedad</label>
          <select id="sel_gravedad" v-model="formCalidad.gravedad" class="form-input" required>
            <option value="Leve">Leve</option>
            <option value="Grave">Grave</option>
            <option value="Rechazo">Rechazo</option>
          </select>
        </div>

        <div class="form-group obs-group">
          <label class="form-label" for="obs">Observaciones de inspección</label>
          <input
            id="obs"
            v-model="formCalidad.observaciones"
            type="text"
            class="form-input"
            placeholder="Ej. Microburbuja en esquina superior derecha"
          />
        </div>

        <div class="form-actions">
          <button type="submit" class="btn btn-primary" :disabled="saving">
            <span v-if="saving" class="spinner"></span>
            <Plus v-else :size="16" />
            <span>Registrar incidencia</span>
          </button>
        </div>
      </form>
    </section>

    <!-- Catálogo de defectos (Solo Admin) -->
    <section v-if="authStore.isAdmin" class="card admin-panel">
      <div class="card-head">
        <h3><Tag :size="16" class="icon-cyan" /> Ampliar Catálogo de Defectos (Admin)</h3>
        <span class="badge badge-admin">Solo Admin</span>
      </div>

      <form @submit.prevent="crearTipoDefecto" class="grid-form">
        <div class="form-group">
          <label class="form-label" for="def_nombre">Nombre del Defecto</label>
          <input
            id="def_nombre"
            v-model="formDefecto.nombre"
            type="text"
            class="form-input"
            placeholder="Ej. Delaminación perimetral"
            required
          />
        </div>

        <div class="form-group obs-group">
          <label class="form-label" for="def_desc">Criterio Técnico</label>
          <input
            id="def_desc"
            v-model="formDefecto.descripcion"
            type="text"
            class="form-input"
            placeholder="Despegue del PVB superior a 2 mm en borde"
          />
        </div>

        <div class="form-actions">
          <button type="submit" class="btn" :disabled="savingDefecto">
            <Plus :size="15" />
            <span>Añadir al catálogo</span>
          </button>
        </div>
      </form>
    </section>

    <!-- Tabla de incidencias -->
    <section class="card">
      <div class="toolbar">
        <h3>Partes Registrados ({{ registrosFiltrados.length }})</h3>
        <div class="filter-pills">
          <button
            v-for="estado in ['TODAS', 'Leve', 'Grave', 'Rechazo']"
            :key="estado"
            class="btn btn-sm"
            :class="{ 'btn-primary': filtroGravedad === estado }"
            @click="filtroGravedad = estado"
          >
            {{ estado }}
          </button>
        </div>
      </div>

      <div v-if="loading" class="state-msg">
        <span class="spinner"></span>
        <span>Cargando partes de calidad...</span>
      </div>

      <div v-else-if="registrosFiltrados.length" class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Pieza</th>
              <th>Defecto</th>
              <th>Gravedad</th>
              <th>Observaciones</th>
              <th v-if="authStore.isAdmin" class="text-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="reg in registrosFiltrados" :key="reg.id_registro">
              <td class="muted">{{ reg.id_registro }}</td>
              <td><strong class="text-cyan">{{ reg.id_pieza }}</strong></td>
              <td>{{ reg.defecto?.nombre || `Defecto #${reg.id_defecto}` }}</td>
              <td>
                <span class="badge" :class="badgeGravedad(reg.gravedad)">
                  {{ reg.gravedad }}
                </span>
              </td>
              <td>{{ reg.observaciones || '—' }}</td>
              <td v-if="authStore.isAdmin" class="actions-cell">
                <button
                  class="btn btn-sm btn-danger"
                  title="Eliminar parte (Solo admin)"
                  @click="eliminarRegistro(reg.id_registro)"
                >
                  <Trash2 :size="14" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <p v-else class="state-msg muted">No hay partes de calidad para el filtro seleccionado.</p>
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
.icon-warn { color: var(--warning); }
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

.obs-group {
  grid-column: span 2;
}

@media (max-width: 640px) {
  .obs-group { grid-column: span 1; }
}

.form-actions {
  display: flex;
  justify-content: flex-end;
}

.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  margin-bottom: 1rem;
  flex-wrap: wrap;
}

.toolbar h3 {
  font-size: 0.96rem;
  font-weight: 600;
}

.filter-pills {
  display: flex;
  gap: 0.4rem;
  flex-wrap: wrap;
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