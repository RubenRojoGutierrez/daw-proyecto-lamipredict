<!-- ============================================================
  ARCHIVO: frontend/src/views/CalidadView.vue
  FUNCIONALIDAD: Gestión de la relación N:M RegistroCalidad
    (Pieza <-> Defecto) en /api/calidad y alta de tipos en
    /api/defectos (solo admin). Alinea los valores de gravedad
    con el backend (BAJA | MEDIA | CRITICA), exige descripcion al
    crear defectos y ordena los partes de más reciente a más antiguo.

  ÍNDICE:
    1. Script setup
       1.1. Importaciones, stores y constantes de gravedad
       1.2. Estado reactivo y formularios
       1.3. Carga inicial y helpers de lista/normalización
       1.4. Propiedad computada de filtrado y orden descendente
       1.5. Acciones CRUD (alta calidad, alta defecto y borrado admin)
    2. Plantilla
       2.1. Cabecera de la vista
       2.2. Formulario de nuevo parte de inspección (N:M)
       2.3. Formulario de catálogo de defectos (solo admin)
       2.4. Tabla de partes registrados con filtros por gravedad
    3. Estilos con ámbito local (scoped)
       3.1. Cabecera, tarjetas y panel admin
       3.2. Formulario adaptable y barra de filtros
       3.3. Tabla responsiva, acciones y estados vacíos
============================================================ -->

<!-- --- 1. Script setup --- -->
<script setup>
// 1.1. Importaciones, stores y constantes de gravedad
import { ref, computed, onMounted } from 'vue';
import api from '../api/axios';
import { useAuthStore } from '../stores/auth.store';
import { useUiStore } from '../stores/ui.store';
import AppLayout from '../components/AppLayout.vue';
import { ShieldAlert, Plus, Trash2, Tag } from 'lucide-vue-next';

const authStore = useAuthStore();
const uiStore = useUiStore();

const GRAVEDADES_OPCIONES = [
  { value: 'BAJA', label: 'Baja' },
  { value: 'MEDIA', label: 'Media' },
  { value: 'CRITICA', label: 'Crítica' },
];

const FILTROS_GRAVEDAD = [
  { value: 'TODAS', label: 'Todas' },
  ...GRAVEDADES_OPCIONES,
];

const GRAVEDADES_MAP = Object.fromEntries(
  GRAVEDADES_OPCIONES.map((item) => [item.value, item.label])
);

// 1.2. Estado reactivo y formularios
const registros = ref([]);
const piezas = ref([]);
const defectos = ref([]);
const loading = ref(true);
const saving = ref(false);
const savingDefecto = ref(false);
const eliminandoId = ref(null);
const filtroGravedad = ref('TODAS');

const formCalidad = ref({
  id_pieza: '',
  id_defecto: '',
  gravedad: 'BAJA',
  observaciones: '',
});

const formDefecto = ref({
  nombre: '',
  descripcion: '',
});

// 1.3. Carga inicial y helpers de lista/normalización
function extraerLista(payload) {
  if (Array.isArray(payload)) return payload;
  return payload?.data || payload?.items || [];
}

function normalizarGravedad(gravedad) {
  return String(gravedad || '')
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function etiquetaGravedad(gravedad) {
  const norm = normalizarGravedad(gravedad);
  return GRAVEDADES_MAP[norm] || gravedad || '—';
}

function badgeGravedad(gravedad) {
  const g = normalizarGravedad(gravedad);
  if (g === 'CRITICA' || g === 'RECHAZO') return 'badge-critica';
  if (g === 'MEDIA' || g === 'GRAVE') return 'badge-media';
  return 'badge-baja';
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
  } catch {
    // El interceptor de Axios muestra el detalle RFC 9457
  } finally {
    loading.value = false;
  }
}

onMounted(cargarDatos);

// 1.4. Propiedad computada de filtrado y orden descendente
const registrosFiltrados = computed(() => {
  // Orden explícito descendente por ID (más recientes arriba)
  const ordenados = [...registros.value].sort(
    (a, b) => Number(b.id_registro || 0) - Number(a.id_registro || 0)
  );
  if (filtroGravedad.value === 'TODAS') return ordenados;
  return ordenados.filter(
    (r) => normalizarGravedad(r.gravedad) === filtroGravedad.value
  );
});

// 1.5. Acciones CRUD (alta calidad, alta defecto y borrado admin)
async function registrarIncidencia() {
  if (saving.value) return;

  const idPieza = String(formCalidad.value.id_pieza || '').trim();
  const idDefecto = Number(formCalidad.value.id_defecto);
  const gravedad = normalizarGravedad(formCalidad.value.gravedad);
  const observaciones = formCalidad.value.observaciones.trim();

  if (!idPieza) {
    uiStore.warning('Selecciona una pieza inspeccionada.');
    return;
  }
  if (!Number.isSafeInteger(idDefecto) || idDefecto <= 0) {
    uiStore.warning('Selecciona un tipo de defecto válido.');
    return;
  }
  if (!GRAVEDADES_MAP[gravedad]) {
    uiStore.warning('La gravedad debe ser Baja, Media o Crítica.');
    return;
  }
  if (observaciones.length > 500) {
    uiStore.warning('Las observaciones no pueden superar los 500 caracteres.');
    return;
  }

  saving.value = true;
  try {
    await api.post('/calidad', {
      id_pieza: idPieza,
      id_defecto: idDefecto,
      gravedad,
      observaciones: observaciones || null,
    });
    uiStore.success('Incidencia de calidad registrada');
    formCalidad.value = {
      id_pieza: '',
      id_defecto: '',
      gravedad: 'BAJA',
      observaciones: '',
    };
    await cargarDatos();
  } catch {
    // Mantiene el formulario relleno; Axios muestra el toast RFC 9457
  } finally {
    saving.value = false;
  }
}

async function crearTipoDefecto() {
  if (savingDefecto.value) return;

  const nombreLimpio = formDefecto.value.nombre.trim();
  const descripcionLimpia = formDefecto.value.descripcion.trim();

  if (nombreLimpio.length < 2 || nombreLimpio.length > 100) {
    uiStore.warning('El nombre del defecto debe tener entre 2 y 100 caracteres.');
    return;
  }
  if (descripcionLimpia.length < 3 || descripcionLimpia.length > 500) {
    uiStore.warning('La descripción técnica es obligatoria (entre 3 y 500 caracteres).');
    return;
  }

  savingDefecto.value = true;
  try {
    await api.post('/defectos', {
      nombre: nombreLimpio,
      descripcion: descripcionLimpia,
    });
    uiStore.success(`Tipo de defecto "${nombreLimpio}" añadido al catálogo`);
    formDefecto.value = { nombre: '', descripcion: '' };
    await cargarDatos();
  } catch {
    // El interceptor de Axios muestra el error RFC 9457 (409/422/403)
  } finally {
    savingDefecto.value = false;
  }
}

async function eliminarRegistro(idRegistro) {
  if (eliminandoId.value === idRegistro) return;
  if (!confirm(`¿Eliminar el parte de calidad #${idRegistro}?`)) return;

  eliminandoId.value = idRegistro;
  try {
    await api.delete(`/calidad/${idRegistro}`);
    uiStore.success(`Parte #${idRegistro} eliminado`);
    await cargarDatos();
  } catch {
    // El interceptor de Axios muestra el error RFC 9457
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
        <h1>Control de Calidad (Relación N:M)</h1>
        <p class="muted">Asignación de defectos tipificados a volúmenes ensamblados</p>
      </div>
    </div>

    <!-- 2.2. Formulario de nuevo parte de inspección (N:M) -->
    <section class="card">
      <div class="card-head">
        <h2><ShieldAlert :size="17" class="icon-warn" aria-hidden="true" /> Nuevo Parte de Inspección</h2>
      </div>

      <form @submit.prevent="registrarIncidencia" class="grid-form">
        <div class="form-group">
          <label class="form-label" for="sel_pieza">Pieza Inspeccionada</label>
          <select id="sel_pieza" v-model="formCalidad.id_pieza" class="form-input" required>
            <option value="" disabled>
              {{ piezas.length ? 'Selecciona una pieza...' : 'No hay piezas disponibles' }}
            </option>
            <option v-for="p in piezas" :key="p.id_pieza" :value="p.id_pieza">
              {{ p.id_pieza }} (Prog. {{ p.programa_fabricacion }})
            </option>
          </select>
        </div>

        <div class="form-group">
          <label class="form-label" for="sel_defecto">Defecto Detectado</label>
          <select id="sel_defecto" v-model="formCalidad.id_defecto" class="form-input" required>
            <option value="" disabled>
              {{ defectos.length ? 'Selecciona tipo de defecto...' : 'No hay defectos en catálogo' }}
            </option>
            <option v-for="d in defectos" :key="d.id_defecto" :value="d.id_defecto">
              {{ d.nombre }}
            </option>
          </select>
        </div>

        <div class="form-group">
          <label class="form-label" for="sel_gravedad">Gravedad</label>
          <select id="sel_gravedad" v-model="formCalidad.gravedad" class="form-input" required>
            <option
              v-for="item in GRAVEDADES_OPCIONES"
              :key="item.value"
              :value="item.value"
            >
              {{ item.label }}
            </option>
          </select>
        </div>

        <div class="form-group obs-group">
          <label class="form-label" for="obs">Observaciones de inspección</label>
          <input
            id="obs"
            v-model="formCalidad.observaciones"
            type="text"
            class="form-input"
            maxlength="500"
            placeholder="Ej. Microburbuja en esquina superior derecha"
          />
        </div>

        <div class="form-actions">
          <button
            type="submit"
            class="btn btn-primary"
            :disabled="saving || !piezas.length || !defectos.length"
          >
            <span v-if="saving" class="spinner" aria-hidden="true"></span>
            <Plus v-else :size="16" aria-hidden="true" />
            <span>Registrar incidencia</span>
          </button>
        </div>
      </form>
    </section>

    <!-- 2.3. Formulario de catálogo de defectos (solo admin) -->
    <section v-if="authStore.isAdmin" class="card admin-panel">
      <div class="card-head">
        <h2><Tag :size="16" class="icon-cyan" aria-hidden="true" /> Ampliar Catálogo de Defectos (Admin)</h2>
        <span class="badge badge-admin">Solo Admin</span>
      </div>

      <form @submit.prevent="crearTipoDefecto" class="grid-form">
        <div class="form-group">
          <label class="form-label" for="def_nombre">Nombre del Defecto</label>
          <input
            id="def_nombre"
            v-model.trim="formDefecto.nombre"
            type="text"
            class="form-input"
            minlength="2"
            maxlength="100"
            placeholder="Ej. Delaminación perimetral"
            required
          />
        </div>

        <div class="form-group obs-group">
          <label class="form-label" for="def_desc">Criterio Técnico (obligatorio)</label>
          <input
            id="def_desc"
            v-model.trim="formDefecto.descripcion"
            type="text"
            class="form-input"
            minlength="3"
            maxlength="500"
            placeholder="Despegue del PVB superior a 2 mm en borde"
            required
          />
        </div>

        <div class="form-actions">
          <button type="submit" class="btn" :disabled="savingDefecto">
            <span v-if="savingDefecto" class="spinner" aria-hidden="true"></span>
            <Plus v-else :size="15" aria-hidden="true" />
            <span>Añadir al catálogo</span>
          </button>
        </div>
      </form>
    </section>

    <!-- 2.4. Tabla de partes registrados con filtros por gravedad -->
    <section class="card">
      <div class="toolbar">
        <h2>Partes Registrados ({{ registrosFiltrados.length }})</h2>
        <div class="filter-pills" role="group" aria-label="Filtrar partes por gravedad">
          <button
            v-for="estado in FILTROS_GRAVEDAD"
            :key="estado.value"
            type="button"
            class="btn btn-sm"
            :class="{ 'btn-primary': filtroGravedad === estado.value }"
            :aria-pressed="filtroGravedad === estado.value"
            @click="filtroGravedad = estado.value"
          >
            {{ estado.label }}
          </button>
        </div>
      </div>

      <div v-if="loading" class="state-msg" role="status">
        <span class="spinner" aria-hidden="true"></span>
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
              <td class="muted cell-nowrap">{{ reg.id_registro }}</td>
              <td class="cell-nowrap"><strong class="text-cyan">{{ reg.id_pieza }}</strong></td>
              <td>{{ reg.defecto?.nombre || `Defecto #${reg.id_defecto}` }}</td>
              <td class="cell-nowrap">
                <span class="badge" :class="badgeGravedad(reg.gravedad)">
                  {{ etiquetaGravedad(reg.gravedad) }}
                </span>
              </td>
              <td class="obs-cell">{{ reg.observaciones || '—' }}</td>
              <td v-if="authStore.isAdmin" class="actions-cell">
                <button
                  type="button"
                  class="btn btn-sm btn-danger"
                  :disabled="eliminandoId === reg.id_registro"
                  title="Eliminar parte (Solo admin)"
                  :aria-label="`Eliminar parte de calidad #${reg.id_registro}`"
                  @click="eliminarRegistro(reg.id_registro)"
                >
                  <span v-if="eliminandoId === reg.id_registro" class="spinner spinner-xs" aria-hidden="true"></span>
                  <Trash2 v-else :size="14" aria-hidden="true" />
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

/* 3.2. Formulario adaptable y barra de filtros */
.grid-form {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 185px), 1fr));
  gap: 0.9rem;
  align-items: end;
}

.obs-group {
  grid-column: span 2;
}

@media (max-width: 640px) {
  .obs-group {
    grid-column: span 1;
  }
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

.toolbar h2 {
  font-size: 0.96rem;
  font-weight: 600;
}

.filter-pills {
  display: flex;
  gap: 0.4rem;
  flex-wrap: wrap;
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

.obs-cell {
  overflow-wrap: anywhere;
}

.text-right {
  text-align: right;
}

.actions-cell {
  display: flex;
  justify-content: flex-end;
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