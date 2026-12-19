// ============================================================
// ARCHIVO: controllers/defecto.controller.js
// FUNCIONALIDAD: Gestiona el CRUD HTTP del catálogo maestro de
//   defectos (/api/defectos): alinea la obligatoriedad de
//   descripcion con prisma/schema.prisma para responder 422 en
//   lugar de errores 500 de Prisma.
//
// ÍNDICE:
//   1. Importaciones y dependencias
//   2. Utilidades y esquemas de validación (Zod)
//      2.1. enteroPositivo — Conversión segura a entero positivo
//      2.2. idParamSchema — Validación del parámetro numérico :id
//      2.3. createDefectoSchema — Alta (nombre y descripcion obligatorios)
//      2.4. updateDefectoSchema — Edición parcial (mínimo un campo)
//   3. Controladores HTTP (/api/defectos)
//      3.1. listarDefectos — Listado de tipos de defecto (200 OK)
//      3.2. obtenerDefecto — Consulta individual por ID (200 OK)
//      3.3. crearDefecto — Alta restringida a admin (201 Created)
//      3.4. actualizarDefecto — Edición restringida a admin (200 OK)
//      3.5. eliminarDefecto — Borrado restringido a admin (204 No Content)
//   4. Exportación del módulo
// ============================================================

// --- 1. Importaciones y dependencias ---
const { z } = require('zod');
const defectoService = require('../services/defecto.service');

// --- 2. Utilidades y esquemas de validación (Zod) ---

// 2.1. enteroPositivo — Conversión segura a entero positivo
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

// 2.2. idParamSchema — Validación del parámetro numérico :id
const idParamSchema = enteroPositivo('El ID de defecto debe ser un entero positivo.');

// 2.3. createDefectoSchema — Alta (nombre y descripcion obligatorios)
// (descripcion es String no opcional en model Defecto de prisma/schema.prisma)
const createDefectoSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(2, 'El nombre del defecto debe tener al menos 2 caracteres.')
    .max(100, 'El nombre del defecto no puede superar los 100 caracteres.'),
  descripcion: z
    .string()
    .trim()
    .min(3, 'La descripción debe tener al menos 3 caracteres.')
    .max(500, 'La descripción no puede superar los 500 caracteres.'),
});

// 2.4. updateDefectoSchema — Edición parcial (mínimo un campo)
const updateDefectoSchema = createDefectoSchema
  .partial()
  .refine((data) => Object.values(data).some((val) => val !== undefined), {
    message: 'Debes indicar al menos un campo para actualizar el defecto.',
  });

// --- 3. Controladores HTTP (/api/defectos) ---

// 3.1. listarDefectos — Listado de tipos de defecto (200 OK)
async function listarDefectos(req, res, next) {
  try {
    const defectos = await defectoService.listarDefectos();
    return res.status(200).json(defectos);
  } catch (error) {
    return next(error);
  }
}

// 3.2. obtenerDefecto — Consulta individual por ID (200 OK)
async function obtenerDefecto(req, res, next) {
  try {
    const id = idParamSchema.parse(req.params.id);
    const defecto = await defectoService.obtenerDefectoPorId(id);
    return res.status(200).json(defecto);
  } catch (error) {
    return next(error);
  }
}

// 3.3. crearDefecto — Alta restringida a admin (201 Created)
async function crearDefecto(req, res, next) {
  try {
    const datosValidados = createDefectoSchema.parse(req.body ?? {});
    const nuevoDefecto = await defectoService.crearDefecto(datosValidados);
    return res.status(201).json(nuevoDefecto);
  } catch (error) {
    return next(error);
  }
}

// 3.4. actualizarDefecto — Edición restringida a admin (200 OK)
async function actualizarDefecto(req, res, next) {
  try {
    const id = idParamSchema.parse(req.params.id);
    const datosValidados = updateDefectoSchema.parse(req.body ?? {});
    const defectoActualizado = await defectoService.actualizarDefecto(id, datosValidados);
    return res.status(200).json(defectoActualizado);
  } catch (error) {
    return next(error);
  }
}

// 3.5. eliminarDefecto — Borrado restringido a admin (204 No Content)
async function eliminarDefecto(req, res, next) {
  try {
    const id = idParamSchema.parse(req.params.id);
    await defectoService.eliminarDefecto(id);
    return res.status(204).send();
  } catch (error) {
    return next(error);
  }
}

// --- 4. Exportación del módulo ---
module.exports = {
  listarDefectos,
  obtenerDefecto,
  crearDefecto,
  actualizarDefecto,
  eliminarDefecto,
};