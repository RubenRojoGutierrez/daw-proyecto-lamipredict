// ============================================================
// 1. IMPORTACIONES, CLIENTE PRISMA Y PARÁMETROS DEL SIMULADOR
// ============================================================

// 1.1. Cliente ORM para inserción directa en PostgreSQL sin pasar por HTTP
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// 1.2. Cadencias de simulación y umbral de retención para plan gratuito de Neon
const INTERVALO_PLC_MS = 2000;
const INTERVALO_PIEZA_MS = 16000;
const RETRASO_INICIAL_MS = 4000;
const MAX_REGISTROS_TELEMETRIA = 1500;
const FRECUENCIA_LIMPIEZA_PIEZAS = 25;

// 1.3. Parámetros base de receta y operación de la línea de laminado
const VELOCIDAD_CINTA_BASE = 12.0;
const RECETA_ACTUAL = '44.2_Claro';
const CANTIDAD_POLVO_FIJO = 3.0;
const RESISTENCIAS_BASE = 20;

// 1.4. Perfiles nominales y ruido térmico de cada sensor
const PERFILES_SENSORES = {
  temp_vidrio_base: { enVacio: 18.0, idealConVidrio: 18.0, ruidoTermico: 0.2 },
  velocidad_lavadora: { enVacio: 0.0, idealConVidrio: 22.0, ruidoTermico: 0.1 },
  temp_agua_lavadora: { enVacio: 25.0, idealConVidrio: 30.0, ruidoTermico: 0.1 },
  temp_entrada_sala_blanca: { enVacio: 20.0, idealConVidrio: 24.0, ruidoTermico: 0.1 },
  temp_ensamblado: { enVacio: 16.0, idealConVidrio: 16.0, ruidoTermico: 0.1 },
  humedad_ensamblado: { enVacio: 26.0, idealConVidrio: 26.0, ruidoTermico: 0.2 },
  presion_calandra_1: { enVacio: 0.0, idealConVidrio: 9.7, ruidoTermico: 0.1 },
  presion_calandra_2: { enVacio: 0.0, idealConVidrio: 21.7, ruidoTermico: 0.1 },
  temp_horno: { enVacio: 150.0, idealConVidrio: 220.0, ruidoTermico: 0.15 },
  temp_salida_horno: { enVacio: 40.0, idealConVidrio: 55.0, ruidoTermico: 0.1 },
};

// ============================================================
// 2. ESTADO EN MEMORIA Y REFERENCIAS DE TEMPORIZADORES
// ============================================================

// 2.1. Estado de recorrido de la lámina en línea
let pasandoVidrio = false;
let idPiezaActual = null;
let contadorPiezas = 1;
let tiempoInicioPieza = 0;

// 2.2. Caché de claves foráneas resueltas dinámicamente desde BD
let idMaquinaActiva = null;
let idUsuarioSistema = null;

// 2.3. Bloqueos contra solapamiento de consultas y referencias de timers
let creandoPieza = false;
let registrandoTelemetria = false;
let timerArranqueInicial = null;
let timerTelemetria = null;
let timerPiezas = null;

// ============================================================
// 3. UTILIDADES DE SIMULACIÓN FÍSICA
// ============================================================

// 3.1. Genera una lectura con ruido acotado redondeada a un decimal
function leerSensorConRuido(valorBase, variacionMaxima) {
  const ruido = (Math.random() * 2 - 1) * variacionMaxima;
  return Number.parseFloat((valorBase + ruido).toFixed(1));
}

// 3.2. Calcula la temperatura de salida del horno en función de la velocidad de cinta
function calcularTempSalida(velocidadActual) {
  const VEL_REFERENCIA = 12.0;
  const TEMP_REFERENCIA = PERFILES_SENSORES.temp_salida_horno.idealConVidrio;
  const tempBaseAjustada = (VEL_REFERENCIA / velocidadActual) * TEMP_REFERENCIA;
  return leerSensorConRuido(tempBaseAjustada, PERFILES_SENSORES.temp_salida_horno.ruidoTermico);
}

// 3.3. Construye el conjunto de lecturas según exista pieza en línea o vacío
function construirLecturas(conVidrio, segundosEnLinea) {
  if (!conVidrio) {
    return {
      temp_vidrio_base: leerSensorConRuido(PERFILES_SENSORES.temp_vidrio_base.enVacio, PERFILES_SENSORES.temp_vidrio_base.ruidoTermico),
      velocidad_lavadora: PERFILES_SENSORES.velocidad_lavadora.enVacio,
      temp_agua_lavadora: leerSensorConRuido(PERFILES_SENSORES.temp_agua_lavadora.enVacio, PERFILES_SENSORES.temp_agua_lavadora.ruidoTermico),
      temp_entrada_sala_blanca: leerSensorConRuido(PERFILES_SENSORES.temp_entrada_sala_blanca.enVacio, PERFILES_SENSORES.temp_entrada_sala_blanca.ruidoTermico),
      temp_ensamblado: leerSensorConRuido(PERFILES_SENSORES.temp_ensamblado.enVacio, PERFILES_SENSORES.temp_ensamblado.ruidoTermico),
      humedad_ensamblado: leerSensorConRuido(PERFILES_SENSORES.humedad_ensamblado.enVacio, PERFILES_SENSORES.humedad_ensamblado.ruidoTermico),
      presion_calandra_1: PERFILES_SENSORES.presion_calandra_1.enVacio,
      presion_calandra_2: PERFILES_SENSORES.presion_calandra_2.enVacio,
      temp_horno: leerSensorConRuido(PERFILES_SENSORES.temp_horno.enVacio, 1.0),
      temp_salida_horno: leerSensorConRuido(PERFILES_SENSORES.temp_salida_horno.enVacio, 1.0),
      resistencias_encendidas: 5,
    };
  }

  return {
    temp_vidrio_base: leerSensorConRuido(PERFILES_SENSORES.temp_vidrio_base.idealConVidrio, PERFILES_SENSORES.temp_vidrio_base.ruidoTermico),
    velocidad_lavadora: leerSensorConRuido(PERFILES_SENSORES.velocidad_lavadora.idealConVidrio, PERFILES_SENSORES.velocidad_lavadora.ruidoTermico),
    temp_agua_lavadora: leerSensorConRuido(PERFILES_SENSORES.temp_agua_lavadora.idealConVidrio, PERFILES_SENSORES.temp_agua_lavadora.ruidoTermico),
    temp_ensamblado: leerSensorConRuido(PERFILES_SENSORES.temp_ensamblado.idealConVidrio, PERFILES_SENSORES.temp_ensamblado.ruidoTermico),
    humedad_ensamblado: leerSensorConRuido(PERFILES_SENSORES.humedad_ensamblado.idealConVidrio, PERFILES_SENSORES.humedad_ensamblado.ruidoTermico),
    temp_horno: leerSensorConRuido(PERFILES_SENSORES.temp_horno.idealConVidrio, PERFILES_SENSORES.temp_horno.ruidoTermico),
    resistencias_encendidas: Math.round(RESISTENCIAS_BASE + (Math.random() * 2 - 1)),

    // 3.3.1. Paso secuencial por estaciones (sala blanca -> calandras -> salida horno)
    temp_entrada_sala_blanca:
      segundosEnLinea >= 2 && segundosEnLinea <= 4
        ? leerSensorConRuido(PERFILES_SENSORES.temp_entrada_sala_blanca.idealConVidrio, PERFILES_SENSORES.temp_entrada_sala_blanca.ruidoTermico)
        : leerSensorConRuido(PERFILES_SENSORES.temp_entrada_sala_blanca.enVacio, PERFILES_SENSORES.temp_entrada_sala_blanca.ruidoTermico),

    presion_calandra_1:
      segundosEnLinea >= 5 && segundosEnLinea <= 7
        ? leerSensorConRuido(PERFILES_SENSORES.presion_calandra_1.idealConVidrio, PERFILES_SENSORES.presion_calandra_1.ruidoTermico)
        : PERFILES_SENSORES.presion_calandra_1.enVacio,

    presion_calandra_2:
      segundosEnLinea >= 6 && segundosEnLinea <= 8
        ? leerSensorConRuido(PERFILES_SENSORES.presion_calandra_2.idealConVidrio, PERFILES_SENSORES.presion_calandra_2.ruidoTermico)
        : PERFILES_SENSORES.presion_calandra_2.enVacio,

    temp_salida_horno:
      segundosEnLinea >= 8 && segundosEnLinea <= 10
        ? calcularTempSalida(VELOCIDAD_CINTA_BASE)
        : leerSensorConRuido(PERFILES_SENSORES.temp_salida_horno.enVacio, 1.0),
  };
}

// ============================================================
// 4. RESOLUCIÓN DE CLAVES FORÁNEAS Y RETENCIÓN DE HISTÓRICO
// ============================================================

// 4.1. Resuelve la máquina activa (prioriza id_maquina 2; respaldo: primera existente)
async function resolverMaquinaActiva() {
  const maquina =
    (await prisma.maquina.findUnique({ where: { id_maquina: 2 } }).catch(() => null)) ||
    (await prisma.maquina.findFirst({ orderBy: { id_maquina: 'asc' } }));

  if (!maquina) {
    console.warn('[PLC-AUTO] No hay máquinas registradas en BD; simulación en espera.');
    return null;
  }

  return maquina.id_maquina;
}

// 4.2. Resuelve el usuario responsable obligatorio de Pieza (prioriza rol admin)
async function resolverUsuarioSistema() {
  const usuario =
    (await prisma.usuario.findFirst({
      where: { rol: 'admin' },
      orderBy: { id_usuario: 'asc' },
    })) ||
    (await prisma.usuario.findFirst({ orderBy: { id_usuario: 'asc' } }));

  if (!usuario) {
    console.warn('[PLC-AUTO] No hay usuarios registrados en BD; creación de piezas en espera.');
    return null;
  }

  return usuario.id_usuario;
}

// 4.3. Mantiene la tabla de telemetría acotada sin afectar a piezas ni registros de calidad
async function limpiarTelemetriaAntigua() {
  try {
    const antiguas = await prisma.telemetria.findMany({
      select: { id_telemetria: true },
      orderBy: { id_telemetria: 'desc' },
      skip: MAX_REGISTROS_TELEMETRIA,
    });

    if (antiguas.length > 0) {
      await prisma.telemetria.deleteMany({
        where: { id_telemetria: { in: antiguas.map((r) => r.id_telemetria) } },
      });
    }
  } catch (error) {
    console.warn('[PLC-AUTO] No se pudo limpiar telemetría antigua:', error.message);
  }
}

// ============================================================
// 5. CICLOS DE GENERACIÓN DE PIEZAS Y TELEMETRÍA
// ============================================================

// 5.1. Inserta una nueva pieza respetando la clave foránea obligatoria id_usuario
async function generarNuevaPieza() {
  if (creandoPieza) {
    return;
  }

  creandoPieza = true;
  try {
    // 5.1.1. Garantiza máquina y usuario válidos en caché
    if (!idMaquinaActiva) {
      idMaquinaActiva = await resolverMaquinaActiva();
      if (!idMaquinaActiva) return;
    }

    if (!idUsuarioSistema) {
      idUsuarioSistema = await resolverUsuarioSistema();
      if (!idUsuarioSistema) return;
    }

    // 5.1.2. Genera identificador de orden (5 dígitos de epoch reducen colisiones tras reinicios)
    const loteSesion = Math.floor(Date.now() / 1000).toString().slice(-5);
    const nuevoId = `PROD-${loteSesion}-${String(contadorPiezas).padStart(3, '0')}`;

    await prisma.pieza.create({
      data: {
        id_pieza: nuevoId,
        id_usuario: idUsuarioSistema,
        programa_fabricacion: 1045,
        numero_carro: 12,
        lote_vidrio_base: 'LOTE-V-8890',
        lote_pvb: 'PVB-EASTMAN-004',
      },
    });

    // 5.1.3. Actualiza el estado físico de la línea tras persistir la pieza
    idPiezaActual = nuevoId;
    pasandoVidrio = true;
    tiempoInicioPieza = Date.now();
    contadorPiezas += 1;

    // 5.1.4. Ejecuta poda periódica aislada del alta de la pieza
    if (contadorPiezas % FRECUENCIA_LIMPIEZA_PIEZAS === 0) {
      await limpiarTelemetriaAntigua();
    }
  } catch (error) {
    console.error('[PLC-AUTO] Error creando pieza:', error.message);
    if (error.code === 'P2003') {
      idUsuarioSistema = null;
    }
    pasandoVidrio = false;
    idPiezaActual = null;
  } finally {
    creandoPieza = false;
  }
}

// 5.2. Registra una muestra de las 11 variables de proceso en la tabla Telemetria
async function registrarCicloTelemetria() {
  if (registrandoTelemetria) {
    return;
  }

  registrandoTelemetria = true;
  try {
    // 5.2.1. Comprueba disponibilidad de máquina activa
    if (!idMaquinaActiva) {
      idMaquinaActiva = await resolverMaquinaActiva();
      if (!idMaquinaActiva) return;
    }

    // 5.2.2. Determina si la lámina sigue dentro de la ventana de paso (10 segundos)
    let segundosEnLinea = 0;
    if (pasandoVidrio) {
      segundosEnLinea = (Date.now() - tiempoInicioPieza) / 1000;
      if (segundosEnLinea > 10) {
        pasandoVidrio = false;
        idPiezaActual = null;
      }
    }

    // 5.2.3. Construye y persiste el registro de telemetría
    const lecturas = construirLecturas(pasandoVidrio, segundosEnLinea);
    await prisma.telemetria.create({
      data: {
        id_maquina: idMaquinaActiva,
        id_pieza: idPiezaActual,
        receta_fabricacion: RECETA_ACTUAL,
        ...lecturas,
        cantidad_polvo_intercalario: CANTIDAD_POLVO_FIJO,
      },
    });
  } catch (error) {
    console.error('[PLC-AUTO] Error registrando telemetría:', error.message);
    if (error.code === 'P2003') {
      idMaquinaActiva = null;
      idPiezaActual = null;
      pasandoVidrio = false;
    }
  } finally {
    registrandoTelemetria = false;
  }
}

// ============================================================
// 6. CICLO DE VIDA DEL SIMULADOR INTEGRADO
// ============================================================

// 6.1. Inicia los temporizadores del gemelo digital (idempotente si ya está activo)
function iniciarSimuladorInterno() {
  if (process.env.AUTO_SIMULATOR === 'false') {
    console.log('[PLC-AUTO] Simulador interno desactivado por configuración (AUTO_SIMULATOR=false).');
    return;
  }

  if (timerArranqueInicial || timerTelemetria || timerPiezas) {
    return;
  }

  console.log('[PLC-AUTO] Gemelo digital integrado activo (ciclo cada 2s).');
  timerArranqueInicial = setTimeout(() => {
    timerArranqueInicial = null;
    generarNuevaPieza();
    timerTelemetria = setInterval(registrarCicloTelemetria, INTERVALO_PLC_MS);
    timerPiezas = setInterval(generarNuevaPieza, INTERVALO_PIEZA_MS);
  }, RETRASO_INICIAL_MS);
}

// 6.2. Detiene temporizadores y cierra el cliente Prisma en apagado ordenado
async function detenerSimuladorInterno() {
  clearTimeout(timerArranqueInicial);
  clearInterval(timerTelemetria);
  clearInterval(timerPiezas);
  timerArranqueInicial = null;
  timerTelemetria = null;
  timerPiezas = null;
  await prisma.$disconnect().catch(() => {});
}

// ============================================================
// 7. EXPORTACIÓN DEL MÓDULO
// ============================================================
module.exports = { iniciarSimuladorInterno, detenerSimuladorInterno };