<script setup>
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
const filtro = ref('');
const editandoId = ref(null);

const form = ref({
  id_pieza: '',
  programa_fabricacion: '',
  numero_carro: '',
  lote_vidrio_base: '',
  lote_pvb: '',
});

function extraerLista(payload) {
  if (Array.isArray(payload)) return payload;
  return payload?.data || payload?.piezas || [];
}

async function cargarPiezas() {
  loading.value = true;
  try {
    const { data } = await api.get('/piezas');
    piezas.value = extraerLista(data);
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
      p.id_pieza?.toLowerCase().includes(q) ||
      p.lote_vidrio_base?.toLowerCase().includes(q) ||
      p.lote_pvb?.toLowerCase().includes(q) ||
      String(p.programa_fabricacion).includes(q)
  );
});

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

async function guardarPieza() {
  saving.value = true;
  try {
    const payload = {
      id_pieza: form.value.id_pieza.trim(),
      programa_fabricacion: Number(form.value.programa_fabricacion),
      numero_carro: Number(form.value.numero_carro),
      lote_vidrio_base: form.value.lote_vidrio_base.trim(),
      lote_pvb: form.value.lote_pvb.trim(),
    };

    if (editandoId.value) {
      const { id_pieza, ...datosActualizados } = payload;
      await api.put(`/piezas/${encodeURIComponent(editandoId.value)}`, datosActualizados);
      uiStore.success(`Pieza ${editandoId.value} actualizada`);
    } else {
      await api.post('/piezas', payload);
      uiStore.success(`Pieza ${payload.id_pieza} registrada correctamente`);
    }

    resetForm();
    await cargarPiezas();
  } finally {
    saving.value = false;
  }
}

async function eliminarPieza(idPieza) {
  if (!confirm(`¿Eliminar la pieza ${idPieza}? Esta acción no se puede deshacer.`)) return;
  await api.delete(`/piezas/${encodeURIComponent(idPieza)}`);
  uiStore.success(`Pieza ${idPieza} eliminada`);
  await cargarPiezas();
}

function esPropietarioOAdmin(pieza) {
  return authStore.isAdmin || pieza.id_usuario === authStore.user?.id_usuario;
}
</script>

<template>
  <AppLayout>
    <div class="page-head">
      <div>
        <h2>Trazabilidad de Piezas</h2>
        <p class="muted">Registro unitario de volúmenes laminados y lotes de materia prima</p>
      </div>
    </div>

    <!-- Formulario de alta / edición -->
    <section class="card form-card">
      <div class="card-title-row">
        <h3>{{ editandoId ? `Editando pieza ${editandoId}` : 'Registrar nueva pieza ensamblada' }}</h3>
        <button v-if="editandoId" type="button" class="btn" @click="resetForm">
          <X :size="15" />
          <span>Cancelar edición</span>
        </button>
      </div>

      <form @submit.prevent="guardarPieza" class="grid-form">
        <div class="form-group">
          <label class="form-label" for="id_pieza">Código Pieza (PK)</label>
          <input
            id="id_pieza"
            v-model="form.id_pieza"
            type="text"
            class="form-input"
            placeholder="PZ-2026-001"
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
            class="form-input"
            placeholder="12"
            required
          />
        </div>

        <div class="form-group">
          <label class="form-label" for="lote_vidrio">Lote Vidrio Base</label>
          <input
            id="lote_vidrio"
            v-model="form.lote_vidrio_base"
            type="text"
            class="form-input"
            placeholder="LOTE-V-8890"
            required
          />
        </div>

        <div class="form-group">
          <label class="form-label" for="lote_pvb">Lote Lámina PVB</label>
          <input
            id="lote_pvb"
            v-model="form.lote_pvb"
            type="text"
            class="form-input"
            placeholder="PVB-EASTMAN-004"
            required
          />
        </div>

        <div class="form-actions">
          <button type="submit" class="btn btn-primary" :disabled="saving">
            <span v-if="saving" class="spinner"></span>
            <Check v-else-if="editandoId" :size="16" />
            <Plus v-else :size="16" />
            <span>{{ editandoId ? 'Guardar cambios' : 'Registrar pieza' }}</span>
          </button>
        </div>
      </form>
    </section>

    <!-- Listado y buscador por lote -->
    <section class="card">
      <div class="table-toolbar">
        <h3>Histórico de Producción ({{ piezasFiltradas.length }})</h3>
        <div class="search-box">
          <Search :size="15" class="muted" />
          <input
            v-model="filtro"
            type="text"
            class="search-input"
            placeholder="Buscar por ID pieza, programa o lote..."
          />
        </div>
      </div>

      <div v-if="loading" class="state-msg">
        <span class="spinner"></span>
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
              <th>Operario</th>
              <th>Fecha / Hora</th>
              <th class="text-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in piezasFiltradas" :key="p.id_pieza">
              <td><strong class="text-cyan">{{ p.id_pieza }}</strong></td>
              <td>{{ p.programa_fabricacion }}</td>
              <td>#{{ p.numero_carro }}</td>
              <td>{{ p.lote_vidrio_base }}</td>
              <td>{{ p.lote_pvb }}</td>
              <td>{{ p.usuario?.nombre || `ID #${p.id_usuario}` }}</td>
              <td class="muted">
                {{ p.timestamp ? new Date(p.timestamp).toLocaleString('es-ES') : '—' }}
              </td>
              <td class="actions-cell">
                <button
                  class="btn btn-sm"
                  :title="esPropietarioOAdmin(p) ? 'Editar pieza' : 'Probar protección Anti-BOLA (403)'"
                  @click="iniciarEdicion(p)"
                >
                  <Pencil :size="14" />
                </button>
                <button
                  class="btn btn-sm btn-danger"
                  :title="esPropietarioOAdmin(p) ? 'Eliminar pieza' : 'Probar protección Anti-BOLA (403)'"
                  @click="eliminarPieza(p.id_pieza)"
                >
                  <Trash2 :size="14" />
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
  margin-bottom: 1rem;
}

.card-title-row h3 {
  font-size: 0.98rem;
  font-weight: 600;
}

.grid-form {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 0.9rem;
  align-items: end;
}

.form-actions {
  display: flex;
  justify-content: flex-end;
}

.table-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  margin-bottom: 1rem;
  flex-wrap: wrap;
}

.table-toolbar h3 {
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
  min-width: 260px;
}

.search-input {
  background: transparent;
  border: none;
  outline: none;
  font-size: 0.85rem;
  width: 100%;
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
  letter-spacing: 0.03em;
}

.data-table td {
  padding: 0.75rem;
  border-bottom: 1px solid rgba(38, 44, 54, 0.65);
}

.data-table tbody tr:hover {
  background: rgba(255, 255, 255, 0.02);
}

.text-right {
  text-align: right;
}

.actions-cell {
  display: flex;
  justify-content: flex-end;
  gap: 0.4rem;
}

.btn-sm {
  padding: 0.4rem 0.55rem;
}

.state-msg {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
  padding: 2.5rem 1rem;
}
</style>