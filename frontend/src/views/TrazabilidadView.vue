<!-- ============================================================
  ARCHIVO: frontend/src/views/TrazabilidadView.vue
  FUNCIONALIDAD: Vista CRUD de trazabilidad unitaria de piezas
    laminadas (/api/piezas). Valida los campos según el backend,
    permite buscar por código/programa/carro/lotes/operario,
    muestra el contador de incidencias M:N y gestiona el bloqueo
    de envíos duplicados y errores RFC 9457 sin fugas en consola.

  ÍNDICE:
    1. Script setup
       1.1. Importaciones, stores y estado reactivo
       1.2. Carga inicial y utilidades de filtrado/visualización
       1.3. Gestión del formulario (reset, edición y guardado validado)
       1.4. Eliminación segura y comprobación de propiedad
    2. Plantilla
       2.1. Cabecera de la vista
       2.2. Formulario de alta / edición de pieza
       2.3. Barra de búsqueda y tabla de histórico con incidencias
    3. Estilos con ámbito local (scoped)
       3.1. Cabecera, tarjetas y formulario adaptable
       3.2. Barra de búsqueda y botón de limpieza
       3.3. Tabla responsiva, acciones y estados vacíos
============================================================ -->

<!-- --- 1. Script setup --- -->
<script setup>
// 1.1. Importaciones, stores y estado reactivo
import { ref, computed, onMounted } from 'vue';
import api from '../api/axios';
import { useAuthStore } from '../stores/auth.store';
import { useUiStore } from '../stores/ui.store';
import AppLayout from '../components/AppLayout.vue';
import { Plus, Pencil, Trash2, Search, X, Check } from 'lucide-vue-next';

const authStore = useAuthStore();
const uiStore = useUiStore();

const piezas = ref([]);
const loading = ref(true);
const saving = ref(false);
const eliminandoId = ref(null);
const filtro = ref('');
const editandoId = ref(null);

const form = ref({
  id_pieza: '',
  programa_fabricacion: '',
  numero_carro: '',
  lote_vidrio_base: '',
  lote_pvb: '',
});

// 1.2. Carga inicial y utilidades de filtrado/visualización
function extraerLista(payload) {
  if (Array.isArray(payload)) return payload;
  return payload?.data || payload?.piezas || [];
}

async function cargarPiezas() {
  loading.value = true;
  try {
    const { data } = await api.get('/piezas');
    piezas.value = extraerLista(data);
  } catch {
    // El interceptor de Axios muestra el error RFC 9457
  } finally {
    loading.value = false;
  }
}

onMounted(cargarPiezas);

const piezasFiltradas = computed(() => {
  const q = filtro.value.trim().toLowerCase();
  if (!q) return piezas.value;
  return piezas.value.filter(
    (p) =>
      String(p.id_pieza ?? '').toLowerCase().includes(q) ||
      String(p.lote_vidrio_base ?? '').toLowerCase().includes(q) ||
      String(p.lote_pvb ?? '').toLowerCase().includes(q) ||
      String(p.programa_fabricacion ?? '').includes(q) ||
      String(p.numero_carro ?? '').includes(q) ||
      String(p.usuario?.nombre ?? '').toLowerCase().includes(q)
  );
});

function claseBadgeDefectos(pieza) {
  const registros = Array.isArray(pieza?.registros_calidad) ? pieza.registros_calidad : [];
  if (!registros.length) return 'badge-user';

  const gravedades = registros.map((r) =>
    String(r?.gravedad || '')
      .trim()
      .toUpperCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
  );

  if (gravedades.includes('CRITICA') || gravedades.includes('RECHAZO')) return 'badge-critica';
  if (gravedades.includes('MEDIA') || gravedades.includes('GRAVE')) return 'badge-media';
  return 'badge-baja';
}

function esPropietarioOAdmin(pieza) {
  return authStore.isAdmin || pieza.id_usuario === authStore.user?.id_usuario;
}

// 1.3. Gestión del formulario (reset, edición y guardado validado)
function resetForm() {
  editandoId.value = null;
  form.value = {
    id_pieza: '',
    programa_fabricacion: '',
    numero_carro: '',
    lote_vidrio_base: '',
    lote_pvb: '',
  };
}

function iniciarEdicion(pieza) {
  editandoId.value = pieza.id_pieza;
  form.value = {
    id_pieza: pieza.id_pieza,
    programa_fabricacion: pieza.programa_fabricacion,
    numero_carro: pieza.numero_carro,
    lote_vidrio_base: pieza.lote_vidrio_base,
    lote_pvb: pieza.lote_pvb,
  };
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function validarFormulario() {
  const idPieza = String(form.value.id_pieza ?? '').trim();
  const programa = Number(form.value.programa_fabricacion);
  const carro = Number(form.value.numero_carro);
  const loteVidrio = String(form.value.lote_vidrio_base ?? '').trim();
  const lotePvb = String(form.value.lote_pvb ?? '').trim();

  if (!editandoId.value && idPieza.length < 3) {
    uiStore.warning('El código de pieza debe tener al menos 3 caracteres.');
    return null;
  }
  if (!Number.isSafeInteger(programa) || programa <= 0) {
    uiStore.warning('El programa de fabricación debe ser un número entero positivo.');
    return null;
  }
  if (!Number.isSafeInteger(carro) || carro <= 0) {
    uiStore.warning('El número de carro debe ser un número entero positivo.');
    return null;
  }
  if (loteVidrio.length < 2) {
    uiStore.warning('El lote de vidrio base debe tener al menos 2 caracteres.');
    return null;
  }
  if (lotePvb.length < 2) {
    uiStore.warning('El lote de lámina PVB debe tener al menos 2 caracteres.');
    return null;
  }

  return {
    id_pieza: idPieza,
    programa_fabricacion: programa,
    numero_carro: carro,
    lote_vidrio_base: loteVidrio,
    lote_pvb: lotePvb,
  };
}

async function guardarPieza() {
  if (saving.value) return;

  const validado = validarFormulario();
  if (!validado) return;

  saving.value = true;
  try {
    if (editandoId.value) {
      const datosActualizados = {
        programa_fabricacion: validado.programa_fabricacion,
        numero_carro: validado.numero_carro,
        lote_vidrio_base: validado.lote_vidrio_base,
        lote_pvb: validado.lote_pvb,
      };
      await api.put(`/piezas/${encodeURIComponent(editandoId.value)}`, datosActualizados);
      uiStore.success(`Pieza ${editandoId.value} actualizada`);
    } else {
      await api.post('/piezas', validado);
      uiStore.success(`Pieza ${validado.id_pieza} registrada correctamente`);
    }

    resetForm();
    await cargarPiezas();
  } catch {
    // Mantiene el formulario relleno para corregir; Axios muestra el detalle RFC 9457
  } finally {
    saving.value = false;
  }
}

// 1.4. Eliminación segura y comprobación de propiedad
async function eliminarPieza(idPieza) {
  if (eliminandoId.value === idPieza) return;
  if (!confirm(`¿Eliminar la pieza ${idPieza}? Esta acción no se puede deshacer.`)) return;

  eliminandoId.value = idPieza;
  try {
    await api.delete(`/piezas/${encodeURIComponent(idPieza)}`);
    uiStore.success(`Pieza ${idPieza} eliminada`);

    if (editandoId.value === idPieza) {
      resetForm();
    }

    await cargarPiezas();
  } catch {
    // El interceptor de Axios muestra el error RFC 9457 (403/404/409)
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
        <h1>Trazabilidad de Piezas</h1>
        <p class="muted">Registro unitario de volúmenes laminados y lotes de materia prima</p>
      </div>
    </div>

    <!-- 2.2. Formulario de alta / edición de pieza -->
    <section class="card form-card">
      <div class="card-title-row">
        <h2>{{ editandoId ? `Editando pieza ${editandoId}` : 'Registrar nueva pieza ensamblada' }}</h2>
        <button v-if="editandoId" type="button" class="btn" @click="resetForm">
          <X :size="15" aria-hidden="true" />
          <span>Cancelar edición</span>
        </button>
      </div>

      <form @submit.prevent="guardarPieza" class="grid-form">
        <div class="form-group">
          <label class="form-label" for="id_pieza">Código Pieza (PK)</label>
          <input
            id="id_pieza"
            v-model.trim="form.id_pieza"
            type="text"
            class="form-input"
            placeholder="PZ-2026-001"
            minlength="3"
            :disabled="Boolean(editandoId)"
            required
          />
        </div>

        <div class="form-group">
          <label class="form-label" for="programa">Programa Fabricación</label>
          <input
            id="programa"
            v-model="form.programa_fabricacion"
            type="number"
            min="1"
            step="1"
            class="form-input"
            placeholder="1045"
            required
          />
        </div>

        <div class="form-group">
          <label class="form-label" for="carro">Nº Carro / Caballete</label>
          <input
            id="carro"
            v-model="form.numero_carro"
            type="number"
            min="1"
            step="1"
            class="form-input"
            placeholder="12"
            required
          />
        </div>

        <div class="form-group">
          <label class="form-label" for="lote_vidrio">Lote Vidrio Base</label>
          <input
            id="lote_vidrio"
            v-model.trim="form.lote_vidrio_base"
            type="text"
            class="form-input"
            placeholder="LOTE-V-8890"
            minlength="2"
            required
          />
        </div>

        <div class="form-group">
          <label class="form-label" for="lote_pvb">Lote Lámina PVB</label>
          <input
            id="lote_pvb"
            v-model.trim="form.lote_pvb"
            type="text"
            class="form-input"
            placeholder="PVB-EASTMAN-004"
            minlength="2"
            required
          />
        </div>

        <div class="form-actions">
          <button type="submit" class="btn btn-primary" :disabled="saving">
            <span v-if="saving" class="spinner" aria-hidden="true"></span>
            <Check v-else-if="editandoId" :size="16" aria-hidden="true" />
            <Plus v-else :size="16" aria-hidden="true" />
            <span>{{ editandoId ? 'Guardar cambios' : 'Registrar pieza' }}</span>
          </button>
        </div>
      </form>
    </section>

    <!-- 2.3. Barra de búsqueda y tabla de histórico con incidencias -->
    <section class="card">
      <div class="table-toolbar">
        <h2>Histórico de Producción ({{ piezasFiltradas.length }})</h2>
        <div class="search-box">
          <Search :size="15" class="muted" aria-hidden="true" />
          <input
            v-model="filtro"
            type="text"
            class="search-input"
            placeholder="Buscar por ID, programa, carro, lote u operario..."
            aria-label="Filtrar piezas"
          />
          <button
            v-if="filtro"
            type="button"
            class="search-clear"
            aria-label="Limpiar búsqueda"
            @click="filtro = ''"
          >
            <X :size="14" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div v-if="loading" class="state-msg" role="status">
        <span class="spinner" aria-hidden="true"></span>
        <span>Cargando piezas...</span>
      </div>

      <div v-else-if="piezasFiltradas.length" class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>ID Pieza</th>
              <th>Programa</th>
              <th>Carro</th>
              <th>Lote Vidrio</th>
              <th>Lote PVB</th>
              <th>Incidencias</th>
              <th>Operario</th>
              <th>Fecha / Hora</th>
              <th class="text-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in piezasFiltradas" :key="p.id_pieza">
              <td class="cell-nowrap"><strong class="text-cyan">{{ p.id_pieza }}</strong></td>
              <td class="cell-nowrap">{{ p.programa_fabricacion }}</td>
              <td class="cell-nowrap">#{{ p.numero_carro }}</td>
              <td>{{ p.lote_vidrio_base }}</td>
              <td>{{ p.lote_pvb }}</td>
              <td class="cell-nowrap">
                <span class="badge" :class="claseBadgeDefectos(p)">
                  {{ p.registros_calidad?.length || 0 }}
                </span>
              </td>
              <td>{{ p.usuario?.nombre || `ID #${p.id_usuario}` }}</td>
              <td class="muted cell-nowrap">
                {{ p.timestamp ? new Date(p.timestamp).toLocaleString('es-ES') : '—' }}
              </td>
              <td class="actions-cell">
                <button
                  type="button"
                  class="btn btn-sm"
                  :title="esPropietarioOAdmin(p) ? 'Editar pieza' : 'Probar protección Anti-BOLA (403)'"
                  :aria-label="`Editar pieza ${p.id_pieza}`"
                  @click="iniciarEdicion(p)"
                >
                  <Pencil :size="14" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  class="btn btn-sm btn-danger"
                  :disabled="eliminandoId === p.id_pieza"
                  :title="esPropietarioOAdmin(p) ? 'Eliminar pieza' : 'Probar protección Anti-BOLA (403)'"
                  :aria-label="`Eliminar pieza ${p.id_pieza}`"
                  @click="eliminarPieza(p.id_pieza)"
                >
                  <span v-if="eliminandoId === p.id_pieza" class="spinner spinner-xs" aria-hidden="true"></span>
                  <Trash2 v-else :size="14" aria-hidden="true" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <p v-else class="state-msg muted">No se encontraron piezas con ese criterio.</p>
    </section>
  </AppLayout>
</template>

<!-- --- 3. Estilos con ámbito local (scoped) --- -->
<style scoped>
/* 3.1. Cabecera, tarjetas y formulario adaptable */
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

.text-cyan {
  color: var(--cyan);
}

.card {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 1.25rem;
  margin-bottom: 1.25rem;
}

.card-title-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;
  margin-bottom: 1rem;
}

.card-title-row h2 {
  font-size: 0.98rem;
  font-weight: 600;
}

.grid-form {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 180px), 1fr));
  gap: 0.9rem;
  align-items: end;
}

.form-actions {
  display: flex;
  justify-content: flex-end;
}

/* 3.2. Barra de búsqueda y botón de limpieza */
.table-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  margin-bottom: 1rem;
  flex-wrap: wrap;
}

.table-toolbar h2 {
  font-size: 0.98rem;
  font-weight: 600;
}

.search-box {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  background: #0d0f13;
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 0.45rem 0.75rem;
  min-width: min(100%, 280px);
}

.search-input {
  background: transparent;
  border: none;
  outline: none;
  font-size: 0.85rem;
  width: 100%;
}

.search-clear {
  background: transparent;
  border: none;
  color: var(--text-muted);
  cursor: pointer;
  display: grid;
  place-items: center;
  padding: 0.15rem;
  border-radius: 4px;
}

.search-clear:hover {
  color: var(--text-main);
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
  letter-spacing: 0.03em;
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
  padding: 0.4rem 0.55rem;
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