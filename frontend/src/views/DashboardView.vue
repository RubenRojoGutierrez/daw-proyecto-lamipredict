<script setup>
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

const loading = ref(true);
const tiempoReal = ref(true);
const telemetria = ref([]);
const piezas = ref([]);
const calidad = ref([]);
const maquinas = ref([]);
let intervalId = null;

function extraerLista(payload) {
  if (Array.isArray(payload)) return payload;
  return payload?.data || payload?.lecturas || payload?.items || [];
}

async function cargarDashboard(silencioso = false) {
  if (!silencioso) loading.value = true;
  try {
    const [resTel, resPiezas, resCalidad, resMaquinas] = await Promise.all([
      api.get('/telemetria'),
      api.get('/piezas'),
      api.get('/calidad'),
      api.get('/maquinas'),
    ]);

    telemetria.value = extraerLista(resTel.data);
    piezas.value = extraerLista(resPiezas.data);
    calidad.value = extraerLista(resCalidad.data);
    maquinas.value = extraerLista(resMaquinas.data);
  } finally {
    if (!silencioso) loading.value = false;
  }
}

onMounted(() => {
  cargarDashboard(false);
  intervalId = setInterval(() => {
    if (tiempoReal.value) {
      cargarDashboard(true);
    }
  }, 2000);
});

onUnmounted(() => {
  if (intervalId) clearInterval(intervalId);
});

// Últimas 20 lecturas ordenadas cronológicamente para las gráficas
const ultimasLecturas = computed(() => {
  const ordenadas = [...telemetria.value].sort(
    (a, b) => new Date(a.timestamp) - new Date(b.timestamp)
  );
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
      data: ultimasLecturas.value.map((t) => Number(t.temp_entrada_sala_blanca)),
      borderColor: '#2dd4bf',
      backgroundColor: 'rgba(45, 212, 191, 0.12)',
      borderWidth: 2,
      pointRadius: 3,
      tension: 0.3,
      fill: true,
    },
    {
      label: 'Ambiente Ensamblado (°C)',
      data: ultimasLecturas.value.map((t) => Number(t.temp_ensamblado)),
      borderColor: '#38bdf8',
      backgroundColor: 'transparent',
      borderWidth: 1.5,
      borderDash: [4, 4],
      pointRadius: 2,
      tension: 0.3,
    },
  ],
}));

const chartSalidaHorno = computed(() => ({
  labels: etiquetasTiempo.value,
  datasets: [
    {
      label: 'Temp. Salida Horno (°C)',
      data: ultimasLecturas.value.map((t) => Number(t.temp_salida_horno)),
      borderColor: '#f97316',
      backgroundColor: 'rgba(249, 115, 22, 0.12)',
      borderWidth: 2,
      pointRadius: 3,
      tension: 0.3,
      fill: true,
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

const ultimosDefectos = computed(() => [...calidad.value].slice(-5).reverse());

function badgeGravedad(gravedad) {
  const g = (gravedad || '').toLowerCase();
  if (g === 'rechazo') return 'badge-rechazo';
  if (g === 'grave') return 'badge-grave';
  return 'badge-leve';
}
</script>

<template>
  <AppLayout>
    <div class="dash-header">
      <div>
        <h2>Panel de Control Industrial</h2>
        <p class="muted">
          Receta activa:
          <strong>{{ ultimaLectura?.receta_fabricacion || 'Sin lecturas activas' }}</strong>
          <template v-if="ultimaLectura?.id_pieza">
            · Pieza en curso: <strong class="text-cyan">{{ ultimaLectura.id_pieza }}</strong>
          </template>
        </p>
      </div>

      <div class="header-actions">
        <button
          class="btn"
          :class="{ 'btn-live-active': tiempoReal }"
          @click="tiempoReal = !tiempoReal"
        >
          <Radio :size="15" :class="{ pulse: tiempoReal }" />
          <span>{{ tiempoReal ? 'En vivo (2s)' : 'Pausado' }}</span>
        </button>

        <button class="btn" @click="cargarDashboard(false)" :disabled="loading">
          <RefreshCw :size="15" :class="{ spin: loading }" />
          <span>Actualizar</span>
        </button>
      </div>
    </div>

    <div v-if="loading && !telemetria.length" class="loading-box">
      <span class="spinner"></span>
      <span>Cargando telemetría y trazabilidad de línea...</span>
    </div>

    <template v-else>
      <section class="kpi-grid">
        <article class="card kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Piezas ensambladas</span>
            <Layers :size="18" class="icon-cyan" />
          </div>
          <div class="kpi-value">{{ piezas.length }}</div>
          <span class="kpi-foot">Volúmenes trazados en base de datos</span>
        </article>

        <article class="card kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Salida Horno</span>
            <Flame :size="18" class="icon-orange" />
          </div>
          <div class="kpi-value">
            {{ ultimaLectura ? `${Number(ultimaLectura.temp_salida_horno).toFixed(1)} °C` : '—' }}
          </div>
          <span class="kpi-foot">Consigna horno: {{ ultimaLectura?.temp_horno ?? '—' }} °C</span>
        </article>

        <article class="card kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Sala Blanca (HR)</span>
            <Droplets :size="18" class="icon-cyan" />
          </div>
          <div class="kpi-value">
            {{ ultimaLectura ? `${Number(ultimaLectura.humedad_ensamblado).toFixed(1)} %` : '—' }}
          </div>
          <span class="kpi-foot">
            Entrada vidrio: {{ ultimaLectura?.temp_entrada_sala_blanca ?? '—' }} °C
          </span>
        </article>

        <article class="card kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Partes de Calidad</span>
            <ShieldAlert :size="18" class="icon-warn" />
          </div>
          <div class="kpi-value">{{ calidad.length }}</div>
          <span class="kpi-foot">Incidencias registradas en inspección</span>
        </article>
      </section>

      <section class="charts-grid">
        <article class="card chart-card">
          <div class="card-head">
            <h3>Temperaturas Sala Blanca (°C)</h3>
            <span class="tag-cyan">Ensamblado PVB</span>
          </div>
          <div class="chart-wrap">
            <Line v-if="ultimasLecturas.length" :data="chartSalaBlanca" :options="chartOptions" />
            <p v-else class="empty-msg">No hay lecturas de telemetría todavía. Lanza simulador_plc.js.</p>
          </div>
        </article>

        <article class="card chart-card">
          <div class="card-head">
            <h3>Temperatura Salida Horno (°C)</h3>
            <span class="tag-orange">Post-calandra</span>
          </div>
          <div class="chart-wrap">
            <Line v-if="ultimasLecturas.length" :data="chartSalidaHorno" :options="chartOptions" />
            <p v-else class="empty-msg">No hay lecturas de telemetría todavía.</p>
          </div>
        </article>
      </section>

      <section class="bottom-grid">
        <article class="card">
          <div class="card-head">
            <h3>Equipos de Línea ({{ maquinas.length }})</h3>
            <Cpu :size="17" class="muted" />
          </div>

          <ul v-if="maquinas.length" class="list">
            <li v-for="m in maquinas" :key="m.id_maquina" class="list-row">
              <div>
                <strong>{{ m.nombre }}</strong>
                <span class="row-sub">Sección: {{ m.seccion }}</span>
              </div>
              <span class="badge badge-leve">Operativa</span>
            </li>
          </ul>
          <p v-else class="empty-msg">No hay máquinas registradas.</p>
        </article>

        <article class="card">
          <div class="card-head">
            <h3>Últimas Incidencias de Calidad</h3>
            <router-link to="/calidad" class="link-more">Ver todas</router-link>
          </div>

          <ul v-if="ultimosDefectos.length" class="list">
            <li v-for="reg in ultimosDefectos" :key="reg.id_registro" class="list-row">
              <div>
                <strong>Pieza {{ reg.id_pieza }}</strong>
                <span class="row-sub">
                  {{ reg.defecto?.nombre || `Defecto #${reg.id_defecto}` }}
                  <template v-if="reg.observaciones"> · {{ reg.observaciones }}</template>
                </span>
              </div>
              <span class="badge" :class="badgeGravedad(reg.gravedad)">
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

<style scoped>
.dash-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  margin-bottom: 1.5rem;
  flex-wrap: wrap;
}

.dash-header h2 {
  font-size: 1.3rem;
  font-weight: 700;
}

.header-actions {
  display: flex;
  gap: 0.6rem;
  align-items: center;
}

.btn-live-active {
  border-color: rgba(45, 212, 191, 0.45);
  color: var(--cyan);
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

.card {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 1.2rem;
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(215px, 1fr));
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

.charts-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(340px, 1fr));
  gap: 1rem;
  margin-bottom: 1.25rem;
}

.card-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
}

.card-head h3 {
  font-size: 0.95rem;
  font-weight: 600;
}

.tag-cyan {
  font-size: 0.72rem;
  color: var(--cyan);
  background: rgba(45, 212, 191, 0.12);
  padding: 0.2rem 0.55rem;
  border-radius: 6px;
}

.tag-orange {
  font-size: 0.72rem;
  color: var(--orange);
  background: rgba(249, 115, 22, 0.12);
  padding: 0.2rem 0.55rem;
  border-radius: 6px;
}

.chart-wrap {
  height: 230px;
  position: relative;
}

.bottom-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(340px, 1fr));
  gap: 1rem;
}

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

.list-row strong {
  display: block;
  font-size: 0.86rem;
}

.row-sub {
  font-size: 0.76rem;
  color: var(--text-muted);
}

.link-more {
  font-size: 0.8rem;
  color: var(--cyan);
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