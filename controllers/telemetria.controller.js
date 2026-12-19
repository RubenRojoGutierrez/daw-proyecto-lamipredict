// ============================================================
// ARCHIVO: controllers/telemetria.controller.js
// FUNCIONALIDAD: Gestiona las peticiones HTTP de telemetría de
//   sensores (/api/telemetria). Valida con Zod las 15 variables
//   del proceso de laminado (incluido id_pieza opcional/nullable)
//   y delega la persistencia y lectura en telemetria.service.js.
//
// ÍNDICE:
//   1. Importaciones y dependencias
//   2. Utilidades y esquemas de validación (Zod)
//      2.1. convertirANumero — Conversión segura desde string numérico
//      2.2. numeroFinito — Número finito con rango opcional (min / max)
//      2.3. enteroPositivo y enteroNoNegativo — Enteros seguros acotados
//      2.4. idPiezaOpcionalSchema — Normaliza cadenas vacías a null
//      2.5. createTelemetriaSchema — Esquema de las 15 variables PLC
//   3. Controladores HTTP (/api/telemetria)
//      3.1. guardarTelemetria — Ingesta de nueva muestra (201 Created)
//      3.2. listarTelemetrias — Listado histórico de lecturas (200 OK)
//      3.3. obtenerUltimasLecturas — Últimas lecturas suavizadas (200 OK)
//   4. Exportación del módulo
// ============================================================

// --- 1. Importaciones y dependencias ---
const { z } = require('zod');
const telemetriaService = require('../services/telemetria.service');

// --- 2. Utilidades y esquemas de validación (Zod) ---

// 2.1. convertirANumero — Conversión segura desde string numérico
// (Evita conversiones implícitas de JS como true -> 1, "" -> 0 o null -> 0)
function convertirANumero(val) {
  if (typeof val === 'number') return val;
  if (typeof val === 'string') {
    const limpio = val.trim();
    if (limpio !== '' && /^-?\d+(?:\.\d+)?$/.test(limpio)) {
      return Number(limpio);
    }
  }
  return val;
}

// 2.2. numeroFinito — Número finito con rango opcional (min / max)
function numeroFinito(mensaje, { min, max } = {}) {
  let base = z.number();
  if (min !== undefined) {
    base = base.min(min, mensaje);
  }
  if (max !== undefined) {
    base = base.max(max, mensaje);
  }
  return z.preprocess(
    convertirANumero,
    base.refine((n) => Number.isFinite(n), { message: mensaje })
  );
}

// 2.3. enteroPositivo y enteroNoNegativo — Enteros seguros acotados
function enteroPositivo(mensaje) {
  return z.preprocess(
    convertirANumero,
    z
      .number()
      .int(mensaje)
      .positive(mensaje)
      .refine((n) => Number.isSafeInteger(n), { message: mensaje })
  );
}

function enteroNoNegativo(mensaje) {
  return z.preprocess(
    convertirANumero,
    z
      .number()
      .int(mensaje)
      .nonnegative(mensaje)
      .refine((n) => Number.isSafeInteger(n), { message: mensaje })
  );
}

// 2.4. idPiezaOpcionalSchema — Normaliza cadenas vacías a null
// (En vacío no hay lámina en línea; evita enviar "" como FK a Prisma)
const idPiezaOpcionalSchema = z.preprocess((val) => {
  if (typeof val === 'string') {
    const limpio = val.trim();
    return limpio === '' ? null : limpio;
  }
  return val;
}, z.string().max(100, 'El código de pieza no puede superar los 100 caracteres.').nullable().optional());

// 2.5. createTelemetriaSchema — Esquema de las 15 variables PLC
const createTelemetriaSchema = z.object({
  id_pieza: idPiezaOpcionalSchema,
  id_maquina: enteroPositivo('El id_maquina debe ser un entero positivo.'),
  receta_fabricacion: z
    .string()
    .trim()
    .min(1, 'La receta de fabricación es obligatoria.')
    .max(100, 'La receta de fabricación no puede superar los 100 caracteres.'),
  temp_vidrio_base: numeroFinito('La temperatura de vidrio base debe ser un número válido.'),
  velocidad_lavadora: numeroFinito('La velocidad de lavadora no puede ser negativa.', { min: 0 }),
  temp_agua_lavadora: numeroFinito('La temperatura del agua de lavadora debe ser un número válido.'),
  temp_entrada_sala_blanca: numeroFinito('La temperatura de entrada a sala blanca debe ser un número válido.'),
  temp_ensamblado: numeroFinito('La temperatura de ensamblado debe ser un número válido.'),
  humedad_ensamblado: numeroFinito('La humedad debe estar entre 0 y 100.', { min: 0, max: 100 }),
  presion_calandra_1: numeroFinito('La presión de calandra 1 no puede ser negativa.', { min: 0 }),
  presion_calandra_2: numeroFinito('La presión de calandra 2 no puede ser negativa.', { min: 0 }),
  cantidad_polvo_intercalario: numeroFinito('La cantidad de polvo intercalario no puede ser negativa.', { min: 0 }),
  temp_horno: numeroFinito('La temperatura del horno debe ser un número válido.'),
  resistencias_encendidas: enteroNoNegativo('Las resistencias encendidas deben ser un entero mayor o igual que 0.'),
  temp_salida_horno: numeroFinito('La temperatura de salida del horno debe ser un número válido.'),
});

// --- 3. Controladores HTTP (/api/telemetria) ---

// 3.1. guardarTelemetria — Ingesta de nueva muestra (201 Created)
async function guardarTelemetria(req, res, next) {
  try {
    const datosValidados = createTelemetriaSchema.parse(req.body ?? {});
    const nuevoRegistro = await telemetriaService.crearTelemetria(datosValidados);
    return res.status(201).json(nuevoRegistro);
  } catch (error) {
    return next(error);
  }
}

// 3.2. listarTelemetrias — Listado histórico de lecturas (200 OK)
async function listarTelemetrias(req, res, next) {
  try {
    const lecturas = await telemetriaService.listarTelemetrias();
    return res.status(200).json(lecturas);
  } catch (error) {
    return next(error);
  }
}

// 3.3. obtenerUltimasLecturas — Últimas lecturas suavizadas (200 OK)
async function obtenerUltimasLecturas(req, res, next) {
  try {
    const lecturasSuavizadas = await telemetriaService.obtenerUltimasLecturas();
    return res.status(200).json(lecturasSuavizadas);
  } catch (error) {
    return next(error);
  }
}

// --- 4. Exportación del módulo ---
module.exports = {
  guardarTelemetria,
  listarTelemetrias,
  obtenerUltimasLecturas,
};