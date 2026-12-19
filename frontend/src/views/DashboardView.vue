<!-- ============================================================
  ARCHIVO: frontend/src/views/DashboardView.vue
  FUNCIONALIDAD: Panel de control en tiempo real de LamiPredict.
    Consulta telemetría cada 2s (sin solapar peticiones y en pausa
    si la pestaña está oculta), refresca piezas/calidad/máquinas
    cada ~10s, renderiza KPIs y gráficas Chart.js y corrige orden
    y severidad (BAJA | MEDIA | CRITICA) de las últimas incidencias.

  ÍNDICE:
    1. Script setup
       1.1. Importaciones y registro de módulos Chart.js
       1.2. Constantes y estado reactivo
       1.3. Helpers de parseo numérico y listas
       1.4. Carga de datos y polling seguro (setTimeout + AbortController)
       1.5. Ciclo de vida y evento visibilitychange
       1.6. Propiedades computadas (KPIs, series de gráficas e incidencias)
       1.7. Mapeo de badges de gravedad (BAJA | MEDIA | CRITICA)
    2. Plantilla
       2.1. Cabecera del panel y controles en vivo
       2.2. Estado de carga inicial
       2.3. Tarjetas KPI
       2.4. Gráficas temporales Chart.js
       2.5. Listados de equipos e últimas incidencias de calidad
    3. Estilos con ámbito local (scoped)
       3.1. Cabecera, avisos y animaciones
       3.2. Tarjetas base y cuadrícula KPI
       3.3. Cuadrículas de gráficas y listados responsivos
       3.4. Filas de lista, enlaces y estados vacíos
============================================================ -->

<!-- --- 1. Script setup --- -->
<script setup>
// 1.1. Importaciones y registro de módulos Chart.js
import { ref, computed, onMounted, onUnmounted } from 'vue';
import api from '../api/axios';
import AppLayout from '../components/AppLayout.vue';
import { Line } from 'vue-chartjs';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import {
  Layers,
  Flame,
  Droplets,
  ShieldAlert,
  RefreshCw,
  Cpu,
  Radio,
} from 'lucide-vue-next';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

// 1.2. Constantes y estado reactivo
const POLLING_MS = 2000;
const CADA_CUANTOS_TICKS_RESTO = 5; // Refresca piezas/calidad/máquinas cada ~10 s

const loading = ref(true);
const refreshing = ref(false);
const tiempoReal = ref(true);
const avisoPolling = ref('');
const telemetria = ref([]);
const piezas = ref([]);
const calidad = ref([]);
const maquinas = ref([]);

let timerId = null;
let activo = true;
let enCurso = false;
let tickCount = 0;
let abortController = null;

// 1.3. Helpers de parseo numérico y listas
function extraerLista(payload) {
  if (Array.isArray(payload)) return payload;
  return payload?.data || payload?.lecturas || payload?.items || [];
}

function aNumeroValido(valor) {
  if (valor === null || valor === undefined || valor === '') return null;
  const num = Number(valor);
  return Number.isFinite(num) ? num : null;
}

function formatearValor(valor, sufijo) {
  const num = aNumeroValido(valor);
  return num !== null ? `${num.toFixed(1)} ${sufijo}` : '—';
}

// 1.4. Carga de datos y polling seguro (setTimeout + AbortController)
function cancelarTimer() {
  if (timerId) {
    clearTimeout(timerId);
    timerId = null;
  }
}

function programarSiguienteTick() {
  cancelarTimer();
  if (!activo || !tiempoReal.value) return;

  timerId = setTimeout(async () => {
    if (!activo || !tiempoReal.value) return;

    if (!document.hidden) {
      tickCount += 1;
      const soloTelemetria = tickCount % CADA_CUANTOS_TICKS_RESTO !== 0;
      await cargarDashboard({ silencioso: true, soloTelemetria });
    }

    programarSiguienteTick();
  }, POLLING_MS);
}

async function cargarDashboard({ silencioso = false, soloTelemetria = false } = {}) {
  if (silencioso && enCurso) return;

  // Una carga manual o inicial cancela una consulta silenciosa previa en vuelo
  if (!silencioso && abortController) {
    abortController.abort();
  }

  const controller = new AbortController();
  abortController = controller;
  enCurso = true;

  if (!silencioso) {
    if (!telemetria.value.length && !piezas.value.length) {
      loading.value = true;
    } else {
      refreshing.value = true;
    }
  }

  const requestConfig = {
    signal: controller.signal,
    silentError: silencioso,
  };

  try {
    if (soloTelemetria) {
      const resTel = await api.get('/telemetria', requestConfig);
      if (abortController === controller) {
        telemetria.value = extraerLista(resTel.data);
        avisoPolling.value = '';
      }
    } else {
      const [resTel, resPiezas, resCalidad, resMaquinas] = await Promise.all([
        api.get('/telemetria', requestConfig),
        api.get('/piezas', requestConfig),
        api.get('/calidad', requestConfig),
        api.get('/maquinas', requestConfig),
      ]);

      if (abortController === controller) {
        telemetria.value = extraerLista(resTel.data);
        piezas.value = extraerLista(resPiezas.data);
        calidad.value = extraerLista(resCalidad.data);
        maquinas.value = extraerLista(resMaquinas.data);
        avisoPolling.value = '';
      }
    }
  } catch (err) {
    if (err.code === 'ERR_CANCELED' || err.name === 'CanceledError') return;
    if (silencioso && abortController === controller) {
      avisoPolling.value = 'Sin respuesta temporal del servidor. Reintentando...';
    }
  } finally {
    if (abortController === controller) {
      abortController = null;
      enCurso = false;
      if (!silencioso) {
        loading.value = false;
        refreshing.value = false;
      }
    }
  }
}

function toggleTiempoReal() {
  tiempoReal.value = !tiempoReal.value;
  if (tiempoReal.value) {
    tickCount = 0;
    cargarDashboard({ silencioso: true, soloTelemetria: true }).finally(programarSiguienteTick);
  } else {
    cancelarTimer();
  }
}

// 1.5. Ciclo de vida y evento visibilitychange
function handleVisibilityChange() {
  if (!document.hidden && tiempoReal.value && activo) {
    programarSiguienteTick();
  }
}

onMounted(async () => {
  activo = true;
  document.addEventListener('visibilitychange', handleVisibilityChange);
  await cargarDashboard({ silencioso: false, soloTelemetria: false });
  programarSiguienteTick();
});

onUnmounted(() => {
  activo = false;
  cancelarTimer();
  document.removeEventListener('visibilitychange', handleVisibilityChange);
  if (abortController) {
    abortController.abort();
    abortController = null;
  }
});

// 1.6. Propiedades computadas (KPIs, series de gráficas e incidencias)
// Últimas 20 lecturas ordenadas cronológicamente (con desempate por id_telemetria)
const ultimasLecturas = computed(() => {
  const ordenadas = [...telemetria.value].sort((a, b) => {
    const diff = new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime();
    if (diff !== 0) return diff;
    return Number(a.id_telemetria || 0) - Number(b.id_telemetria || 0);
  });
  return ordenadas.slice(-20);
});

const ultimaLectura = computed(() => {
  return ultimasLecturas.value[ultimasLecturas.value.length - 1] || null;
});

const etiquetasTiempo = computed(() =>
  ultimasLecturas.value.map((t) =>
    new Date(t.timestamp).toLocaleTimeString('es-ES', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  )
);

const chartSalaBlanca = computed(() => ({
  labels: etiquetasTiempo.value,
  datasets: [
    {
      label: 'Entrada Sala Blanca (°C)',
      data: ultimasLecturas.value.map((t) => aNumeroValido(t.temp_entrada_sala_blanca)),
      borderColor: '#2dd4bf',
      backgroundColor: 'rgba(45, 212, 191, 0.12)',
      borderWidth: 2,
      pointRadius: 3,
      tension: 0.3,
      fill: true,
      spanGaps: true,
    },
    {
      label: 'Ambiente Ensamblado (°C)',
      data: ultimasLecturas.value.map((t) => aNumeroValido(t.temp_ensamblado)),
      borderColor: '#38bdf8',
      backgroundColor: 'transparent',
      borderWidth: 1.5,
      borderDash: [4, 4],
      pointRadius: 2,
      tension: 0.3,
      spanGaps: true,
    },
  ],
}));

const chartSalidaHorno = computed(() => ({
  labels: etiquetasTiempo.value,
  datasets: [
    {
      label: 'Temp. Salida Horno (°C)',
      data: ultimasLecturas.value.map((t) => aNumeroValido(t.temp_salida_horno)),
      borderColor: '#f97316',
      backgroundColor: 'rgba(249, 115, 22, 0.12)',
      borderWidth: 2,
      pointRadius: 3,
      tension: 0.3,
      fill: true,
      spanGaps: true,
    },
  ],
}));

const chartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  animation: { duration: 0 },
  plugins: {
    legend: {
      display: true,
      labels: { color: '#9ca3af', boxWidth: 12, font: { size: 11 } },
    },
    tooltip: {
      backgroundColor: '#181c23',
      titleColor: '#f3f4f6',
      bodyColor: '#d1d5db',
      borderColor: '#262c36',
      borderWidth: 1,
    },
  },
  scales: {
    x: {
      ticks: { color: '#9ca3af', maxTicksLimit: 7, font: { size: 11 } },
      grid: { color: 'rgba(38, 44, 54, 0.6)' },
    },
    y: {
      ticks: { color: '#9ca3af', font: { size: 11 } },
      grid: { color: 'rgba(38, 44, 54, 0.6)' },
    },
  },
};

// Orden explícito descendente por ID para mostrar siempre las 5 incidencias más recientes
const ultimosDefectos = computed(() =>
  [...calidad.value]
    .sort((a, b) => Number(b.id_registro || 0) - Number(a.id_registro || 0))
    .slice(0, 5)
);

// 1.7. Mapeo de badges de gravedad (BAJA | MEDIA | CRITICA)
function badgeGravedad(gravedad) {
  const g = String(gravedad || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (g === 'critica' || g === 'rechazo') return 'badge-critica';
  if (g === 'media' || g === 'grave') return 'badge-media';
  return 'badge-baja';
}
</script>

<!-- --- 2. Plantilla --- -->
<template>
  <AppLayout>
    <!-- 2.1. Cabecera del panel y controles en vivo -->
    <div class="dash-header">
      <div>
        <h1>Panel de Control Industrial</h1>
        <p class="muted">
          Receta activa:
          <strong>{{ ultimaLectura?.receta_fabricacion || 'Sin lecturas activas' }}</strong>
          <template v-if="ultimaLectura?.id_pieza">
            · Pieza en curso: <strong class="text-cyan">{{ ultimaLectura.id_pieza }}</strong>
          </template>
        </p>
        <p v-if="avisoPolling" class="polling-warn" role="status">
          {{ avisoPolling }}
        </p>
      </div>

      <div class="header-actions">
        <button
          type="button"
          class="btn"
          :class="{ 'btn-live-active': tiempoReal }"
          :aria-pressed="tiempoReal"
          @click="toggleTiempoReal"
        >
          <Radio :size="15" :class="{ pulse: tiempoReal }" aria-hidden="true" />
          <span>{{ tiempoReal ? 'En vivo (2s)' : 'Pausado' }}</span>
        </button>

        <button
          type="button"
          class="btn"
          :disabled="loading || refreshing"
          @click="cargarDashboard({ silencioso: false, soloTelemetria: false })"
        >
          <RefreshCw :size="15" :class="{ spin: loading || refreshing }" aria-hidden="true" />
          <span>Actualizar</span>
        </button>
      </div>
    </div>

    <!-- 2.2. Estado de carga inicial -->
    <div v-if="loading && !telemetria.length" class="loading-box" role="status">
      <span class="spinner" aria-hidden="true"></span>
      <span>Cargando telemetría y trazabilidad de línea...</span>
    </div>

    <template v-else>
      <!-- 2.3. Tarjetas KPI -->
      <section class="kpi-grid" aria-label="Indicadores principales">
        <article class="card kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Piezas ensambladas</span>
            <Layers :size="18" class="icon-cyan" aria-hidden="true" />
          </div>
          <div class="kpi-value">{{ piezas.length }}</div>
          <span class="kpi-foot">Visibles según tu rol en base de datos</span>
        </article>

        <article class="card kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Salida Horno</span>
            <Flame :size="18" class="icon-orange" aria-hidden="true" />
          </div>
          <div class="kpi-value">
            {{ ultimaLectura ? formatearValor(ultimaLectura.temp_salida_horno, '°C') : '—' }}
          </div>
          <span class="kpi-foot">
            Consigna horno: {{ ultimaLectura ? formatearValor(ultimaLectura.temp_horno, '°C') : '—' }}
          </span>
        </article>

        <article class="card kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Sala Blanca (HR)</span>
            <Droplets :size="18" class="icon-cyan" aria-hidden="true" />
          </div>
          <div class="kpi-value">
            {{ ultimaLectura ? formatearValor(ultimaLectura.humedad_ensamblado, '%') : '—' }}
          </div>
          <span class="kpi-foot">
            Entrada vidrio: {{ ultimaLectura ? formatearValor(ultimaLectura.temp_entrada_sala_blanca, '°C') : '—' }}
          </span>
        </article>

        <article class="card kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Partes de Calidad</span>
            <ShieldAlert :size="18" class="icon-warn" aria-hidden="true" />
          </div>
          <div class="kpi-value">{{ calidad.length }}</div>
          <span class="kpi-foot">Incidencias registradas en inspección</span>
        </article>
      </section>

      <!-- 2.4. Gráficas temporales Chart.js -->
      <section class="charts-grid" aria-label="Gráficas de telemetría">
        <article class="card chart-card">
          <div class="card-head">
            <h2>Temperaturas Sala Blanca (°C)</h2>
            <span class="tag-cyan">Ensamblado PVB</span>
          </div>
          <div class="chart-wrap">
            <Line v-if="ultimasLecturas.length" :data="chartSalaBlanca" :options="chartOptions" />
            <p v-else class="empty-msg">
              No hay lecturas de telemetría todavía. Activa el simulador automático o lanza simulador_plc.js.
            </p>
          </div>
        </article>

        <article class="card chart-card">
          <div class="card-head">
            <h2>Temperatura Salida Horno (°C)</h2>
            <span class="tag-orange">Post-calandra</span>
          </div>
          <div class="chart-wrap">
            <Line v-if="ultimasLecturas.length" :data="chartSalidaHorno" :options="chartOptions" />
            <p v-else class="empty-msg">No hay lecturas de telemetría todavía.</p>
          </div>
        </article>
      </section>

      <!-- 2.5. Listados de equipos e últimas incidencias de calidad -->
      <section class="bottom-grid">
        <article class="card">
          <div class="card-head">
            <h2>Equipos de Línea ({{ maquinas.length }})</h2>
            <Cpu :size="17" class="muted" aria-hidden="true" />
          </div>

          <ul v-if="maquinas.length" class="list">
            <li v-for="m in maquinas" :key="m.id_maquina" class="list-row">
              <div class="row-text">
                <strong>{{ m.nombre }}</strong>
                <span class="row-sub">Sección: {{ m.seccion }}</span>
              </div>
              <span class="badge badge-baja">Operativa</span>
            </li>
          </ul>
          <p v-else class="empty-msg">No hay máquinas registradas.</p>
        </article>

        <article class="card">
          <div class="card-head">
            <h2>Últimas Incidencias de Calidad</h2>
            <router-link to="/calidad" class="link-more">Ver todas</router-link>
          </div>

          <ul v-if="ultimosDefectos.length" class="list">
            <li v-for="reg in ultimosDefectos" :key="reg.id_registro" class="list-row">
              <div class="row-text">
                <strong>Pieza {{ reg.id_pieza }}</strong>
                <span class="row-sub">
                  {{ reg.defecto?.nombre || `Defecto #${reg.id_defecto}` }}
                  <template v-if="reg.observaciones"> · {{ reg.observaciones }}</template>
                </span>
              </div>
              <span class="badge badge-nowrap" :class="badgeGravedad(reg.gravedad)">
                {{ reg.gravedad }}
              </span>
            </li>
          </ul>
          <p v-else class="empty-msg">Sin defectos registrados en línea.</p>
        </article>
      </section>
    </template>
  </AppLayout>
</template>

<!-- --- 3. Estilos con ámbito local (scoped) --- -->
<style scoped>
/* 3.1. Cabecera, avisos y animaciones */
.dash-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  margin-bottom: 1.5rem;
  flex-wrap: wrap;
}

.dash-header h1 {
  font-size: 1.3rem;
  font-weight: 700;
}

.header-actions {
  display: flex;
  gap: 0.6rem;
  align-items: center;
  flex-wrap: wrap;
}

.btn-live-active {
  border-color: rgba(45, 212, 191, 0.45);
  color: var(--cyan);
}

.polling-warn {
  margin-top: 0.25rem;
  font-size: 0.78rem;
  color: #fde047;
}

.text-cyan {
  color: var(--cyan);
}

.muted {
  color: var(--text-muted);
  font-size: 0.85rem;
}

.spin {
  animation: spin 0.8s linear infinite;
}

.pulse {
  animation: pulse 1.5s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.35; }
}

.loading-box {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  padding: 4rem 1rem;
  color: var(--text-muted);
}

/* 3.2. Tarjetas base y cuadrícula KPI */
.card {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 1.2rem;
  min-width: 0;
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 215px), 1fr));
  gap: 1rem;
  margin-bottom: 1.25rem;
}

.kpi-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.55rem;
}

.kpi-label {
  font-size: 0.82rem;
  color: var(--text-muted);
  font-weight: 500;
}

.kpi-value {
  font-size: 1.75rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  margin-bottom: 0.25rem;
}

.kpi-foot {
  font-size: 0.76rem;
  color: var(--text-muted);
}

.icon-cyan { color: var(--cyan); }
.icon-orange { color: var(--orange); }
.icon-warn { color: var(--warning); }

/* 3.3. Cuadrículas de gráficas y listados responsivos */
.charts-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
  gap: 1rem;
  margin-bottom: 1.25rem;
}

.card-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 1rem;
}

.card-head h2 {
  font-size: 0.95rem;
  font-weight: 600;
}

.tag-cyan {
  font-size: 0.72rem;
  color: var(--cyan);
  background: rgba(45, 212, 191, 0.12);
  padding: 0.2rem 0.55rem;
  border-radius: 6px;
  white-space: nowrap;
}

.tag-orange {
  font-size: 0.72rem;
  color: var(--orange);
  background: rgba(249, 115, 22, 0.12);
  padding: 0.2rem 0.55rem;
  border-radius: 6px;
  white-space: nowrap;
}

.chart-wrap {
  height: 230px;
  position: relative;
}

.bottom-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
  gap: 1rem;
}

/* 3.4. Filas de lista, enlaces y estados vacíos */
.list {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.list-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
  padding: 0.65rem 0.8rem;
  background: #12151b;
  border: 1px solid var(--border);
  border-radius: 8px;
}

.row-text {
  min-width: 0;
  overflow-wrap: anywhere;
}

.list-row strong {
  display: block;
  font-size: 0.86rem;
}

.row-sub {
  font-size: 0.76rem;
  color: var(--text-muted);
}

.badge-nowrap {
  flex-shrink: 0;
  white-space: nowrap;
}

.link-more {
  font-size: 0.8rem;
  color: var(--cyan);
  white-space: nowrap;
}

.link-more:hover {
  text-decoration: underline;
}

.empty-msg {
  color: var(--text-muted);
  font-size: 0.85rem;
  padding: 1.5rem 0;
  text-align: center;
}
</style>