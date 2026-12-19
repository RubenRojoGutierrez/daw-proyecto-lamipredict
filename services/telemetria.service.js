// ============================================================
// ARCHIVO: services/telemetria.service.js
// FUNCIONALIDAD: Lógica de negocio para series temporales de
//   sensores (/api/telemetria). Valida claves foráneas de máquina
//   y pieza opcional en transacción al insertar, acota el listado
//   histórico y aplica media móvil sobre las últimas lecturas.
//
// ÍNDICE:
//   1. Importaciones, cliente Prisma y constantes de suavizado
//      1.1. Dependencias y cliente ORM
//      1.2. Parámetros de ventana móvil, límites y variables suavizadas
//   2. Funciones de ayuda internas
//      2.1. redondearUnDecimal — Redondeo aritmético a 1 decimal
//      2.2. suavizarLecturas — Media móvil de ventana descendente
//      2.3. validarReferencias — Comprueba máquina y pieza opcional en transacción
//   3. Operaciones de servicio sobre Telemetria
//      3.1. crearTelemetria — Alta atómica con validación de claves foráneas
//      3.2. listarTelemetrias — Últimas 50 muestras ordenadas
//      3.3. obtenerUltimasLecturas — Últimas 5 lecturas con media móvil
//   4. Exportación del módulo
// ============================================================

// --- 1. Importaciones, cliente Prisma y constantes de suavizado ---

// 1.1. Dependencias y cliente ORM
const { PrismaClient } = require('@prisma/client');
const { AppError } = require('../middlewares/errorHandler');

const prisma = new PrismaClient();

// 1.2. Parámetros de ventana móvil, límites y variables suavizadas
const VENTANA_MEDIA_MOVIL = 3;
const LECTURAS_A_DEVOLVER = 5;
const LIMITE_LISTADO_HISTORICO = 50;

const VARIABLES_SUAVIZADAS = [
  'temp_vidrio_base',
  'temp_agua_lavadora',
  'temp_entrada_sala_blanca',
  'temp_ensamblado',
  'presion_calandra_1',
  'presion_calandra_2',
  'temp_horno',
  'temp_salida_horno',
];

// --- 2. Funciones de ayuda internas ---

// 2.1. redondearUnDecimal — Redondeo aritmético a 1 decimal
function redondearUnDecimal(valor) {
  return Math.round(valor * 10) / 10;
}

// 2.2. suavizarLecturas — Media móvil de ventana descendente
// (Requiere registros ordenados de más reciente a más antiguo)
function suavizarLecturas(lecturas) {
  return lecturas.map((lectura, indice) => {
    const ventana = lecturas.slice(indice, indice + VENTANA_MEDIA_MOVIL);
    const suavizada = { ...lectura };

    for (const campo of VARIABLES_SUAVIZADAS) {
      const valores = ventana
        .map((fila) => fila[campo])
        .filter((valor) => typeof valor === 'number' && Number.isFinite(valor));

      if (valores.length === 0) continue;

      const media = valores.reduce((suma, valor) => suma + valor, 0) / valores.length;
      suavizada[campo] = redondearUnDecimal(media);
    }

    return suavizada;
  });
}

// 2.3. validarReferencias — Comprueba máquina y pieza opcional en transacción
async function validarReferencias(tx, idMaquina, idPieza) {
  const maquina = await tx.maquina.findUnique({
    where: { id_maquina: idMaquina },
    select: { id_maquina: true },
  });

  if (!maquina) {
    throw new AppError(
      404,
      'Máquina No Encontrada',
      `No existe ninguna máquina con el ID ${idMaquina}.`,
      'https://api.lamipredict.es/errors/not-found'
    );
  }

  if (idPieza !== null) {
    const pieza = await tx.pieza.findUnique({
      where: { id_pieza: idPieza },
      select: { id_pieza: true },
    });

    if (!pieza) {
      throw new AppError(
        404,
        'Pieza No Encontrada',
        `No existe ninguna pieza con el código ${idPieza}.`,
        'https://api.lamipredict.es/errors/not-found'
      );
    }
  }
}

// --- 3. Operaciones de servicio sobre Telemetria ---

// 3.1. crearTelemetria — Alta atómica con validación de claves foráneas
async function crearTelemetria(datosSensor) {
  const idPiezaNormalizado =
    datosSensor.id_pieza === undefined ||
    datosSensor.id_pieza === null ||
    String(datosSensor.id_pieza).trim() === ''
      ? null
      : String(datosSensor.id_pieza).trim();

  return prisma.$transaction(async (tx) => {
    await validarReferencias(tx, datosSensor.id_maquina, idPiezaNormalizado);

    return tx.telemetria.create({
      data: {
        id_pieza: idPiezaNormalizado,
        id_maquina: datosSensor.id_maquina,
        receta_fabricacion: String(datosSensor.receta_fabricacion).trim(),
        temp_vidrio_base: datosSensor.temp_vidrio_base,
        velocidad_lavadora: datosSensor.velocidad_lavadora,
        temp_agua_lavadora: datosSensor.temp_agua_lavadora,
        temp_entrada_sala_blanca: datosSensor.temp_entrada_sala_blanca,
        temp_ensamblado: datosSensor.temp_ensamblado,
        humedad_ensamblado: datosSensor.humedad_ensamblado,
        presion_calandra_1: datosSensor.presion_calandra_1,
        presion_calandra_2: datosSensor.presion_calandra_2,
        cantidad_polvo_intercalario: datosSensor.cantidad_polvo_intercalario,
        temp_horno: datosSensor.temp_horno,
        resistencias_encendidas: datosSensor.resistencias_encendidas,
        temp_salida_horno: datosSensor.temp_salida_horno,
      },
    });
  });
}

// 3.2. listarTelemetrias — Últimas 50 muestras ordenadas
async function listarTelemetrias() {
  return prisma.telemetria.findMany({
    orderBy: [{ timestamp: 'desc' }, { id_telemetria: 'desc' }],
    take: LIMITE_LISTADO_HISTORICO,
  });
}

// 3.3. obtenerUltimasLecturas — Últimas 5 lecturas con media móvil
async function obtenerUltimasLecturas() {
  const lecturasCrudas = await prisma.telemetria.findMany({
    orderBy: [{ timestamp: 'desc' }, { id_telemetria: 'desc' }],
    take: LECTURAS_A_DEVOLVER + VENTANA_MEDIA_MOVIL - 1,
  });

  return suavizarLecturas(lecturasCrudas).slice(0, LECTURAS_A_DEVOLVER);
}

// --- 4. Exportación del módulo ---
module.exports = {
  crearTelemetria,
  listarTelemetrias,
  obtenerUltimasLecturas,
};