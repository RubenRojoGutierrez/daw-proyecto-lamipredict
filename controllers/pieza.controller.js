// ============================================================
// ARCHIVO: controllers/pieza.controller.js
// FUNCIONALIDAD: Gestiona el CRUD HTTP de trazabilidad de piezas
//   (/api/piezas): valida parámetros y payloads con Zod y delega
//   la persistencia y control de usuario en pieza.service.js.
//
// ÍNDICE:
//   1. Importaciones y dependencias
//   2. Utilidades y esquemas de validación (Zod)
//      2.1. enteroPositivo — Conversión segura a entero positivo
//      2.2. idPiezaParamSchema — Validación del parámetro :id
//      2.3. createPiezaSchema — Alta de pieza
//      2.4. updatePiezaSchema — Edición parcial (sin id_pieza)
//   3. Controladores HTTP (/api/piezas)
//      3.1. listarPiezas — Listado de piezas (200 OK)
//      3.2. obtenerPieza — Consulta individual por código (200 OK)
//      3.3. crearPieza — Alta asignada a req.user (201 Created)
//      3.4. actualizarPieza — Edición parcial (200 OK)
//      3.5. eliminarPieza — Borrado de pieza (204 No Content)
//   4. Exportación del módulo
// ============================================================

// --- 1. Importaciones y dependencias ---
const { z } = require('zod');
const piezaService = require('../services/pieza.service');

// --- 2. Utilidades y esquemas de validación (Zod) ---

// 2.1. enteroPositivo — Conversión segura a entero positivo
// (Acepta strings numéricos de formularios; evita true -> 1, "" -> 0 o null -> 0)
function enteroPositivo(mensaje) {
  return z.preprocess((val) => {
    if (typeof val === 'number') return val;
    if (typeof val === 'string') {
      const limpio = val.trim();
      if (limpio !== '' && /^-?\d+$/.test(limpio)) {
        return Number(limpio);
      }
    }
    return val;
  }, z.number().int(mensaje).positive(mensaje).refine((n) => Number.isSafeInteger(n), { message: mensaje }));
}

// 2.2. idPiezaParamSchema — Validación del parámetro :id
const idPiezaParamSchema = z
  .string()
  .trim()
  .min(1, 'El identificador de pieza es obligatorio.');

// 2.3. createPiezaSchema — Alta de pieza
const createPiezaSchema = z.object({
  id_pieza: z.string().trim().min(3, 'El código de pieza debe tener al menos 3 caracteres.'),
  programa_fabricacion: enteroPositivo('El programa debe ser un entero positivo.'),
  numero_carro: enteroPositivo('El número de carro debe ser un entero positivo.'),
  lote_vidrio_base: z.string().trim().min(2, 'El lote de vidrio base es obligatorio.'),
  lote_pvb: z.string().trim().min(2, 'El lote de PVB es obligatorio.'),
});

// 2.4. updatePiezaSchema — Edición parcial (sin id_pieza)
const updatePiezaSchema = createPiezaSchema
  .omit({ id_pieza: true })
  .partial()
  .refine((data) => Object.values(data).some((val) => val !== undefined), {
    message: 'Debes indicar al menos un campo para actualizar la pieza.',
  });

// --- 3. Controladores HTTP (/api/piezas) ---

// 3.1. listarPiezas — Listado de piezas (200 OK)
async function listarPiezas(req, res, next) {
  try {
    const piezas = await piezaService.listarPiezas(req.user);
    return res.status(200).json(piezas);
  } catch (error) {
    return next(error);
  }
}

// 3.2. obtenerPieza — Consulta individual por código (200 OK)
async function obtenerPieza(req, res, next) {
  try {
    const idPieza = idPiezaParamSchema.parse(req.params.id);
    const pieza = await piezaService.obtenerPiezaPorId(idPieza, req.user);
    return res.status(200).json(pieza);
  } catch (error) {
    return next(error);
  }
}

// 3.3. crearPieza — Alta asignada a req.user (201 Created)
async function crearPieza(req, res, next) {
  try {
    const datosValidados = createPiezaSchema.parse(req.body ?? {});
    const nuevaPieza = await piezaService.crearPieza(datosValidados, req.user);
    return res.status(201).json(nuevaPieza);
  } catch (error) {
    return next(error);
  }
}

// 3.4. actualizarPieza — Edición parcial (200 OK)
async function actualizarPieza(req, res, next) {
  try {
    const idPieza = idPiezaParamSchema.parse(req.params.id);
    const datosValidados = updatePiezaSchema.parse(req.body ?? {});
    const piezaActualizada = await piezaService.actualizarPieza(idPieza, datosValidados, req.user);
    return res.status(200).json(piezaActualizada);
  } catch (error) {
    return next(error);
  }
}

// 3.5. eliminarPieza — Borrado de pieza (204 No Content)
async function eliminarPieza(req, res, next) {
  try {
    const idPieza = idPiezaParamSchema.parse(req.params.id);
    await piezaService.eliminarPieza(idPieza, req.user);
    return res.status(204).send();
  } catch (error) {
    return next(error);
  }
}

// --- 4. Exportación del módulo ---
module.exports = {
  listarPiezas,
  obtenerPieza,
  crearPieza,
  actualizarPieza,
  eliminarPieza,
};