// ============================================================
// ARCHIVO: controllers/maquina.controller.js
// FUNCIONALIDAD: Gestiona el CRUD HTTP del catálogo de máquinas
//   (/api/maquinas): valida IDs numéricos y campos de planta con
//   Zod y delega la persistencia en maquina.service.js.
//
// ÍNDICE:
//   1. Importaciones y dependencias
//   2. Utilidades y esquemas de validación (Zod)
//      2.1. enteroPositivo — Conversión segura a entero positivo
//      2.2. idParamSchema — Validación del parámetro numérico :id
//      2.3. createMaquinaSchema — Alta de estación de planta
//      2.4. updateMaquinaSchema — Edición parcial (mínimo un campo)
//   3. Controladores HTTP (/api/maquinas)
//      3.1. listarMaquinas — Listado de máquinas (200 OK)
//      3.2. obtenerMaquina — Consulta individual por ID (200 OK)
//      3.3. crearMaquina — Alta restringida a admin (201 Created)
//      3.4. actualizarMaquina — Edición restringida a admin (200 OK)
//      3.5. eliminarMaquina — Borrado restringido a admin (204 No Content)
//   4. Exportación del módulo
// ============================================================

// --- 1. Importaciones y dependencias ---
const { z } = require('zod');
const maquinaService = require('../services/maquina.service');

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
const idParamSchema = enteroPositivo('El ID de máquina debe ser un entero positivo.');

// 2.3. createMaquinaSchema — Alta de estación de planta
const createMaquinaSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(2, 'El nombre de la máquina debe tener al menos 2 caracteres.')
    .max(100, 'El nombre de la máquina no puede superar los 100 caracteres.'),
  seccion: z
    .string()
    .trim()
    .min(2, 'La sección debe tener al menos 2 caracteres.')
    .max(100, 'La sección no puede superar los 100 caracteres.'),
});

// 2.4. updateMaquinaSchema — Edición parcial (mínimo un campo)
const updateMaquinaSchema = createMaquinaSchema
  .partial()
  .refine((data) => Object.values(data).some((val) => val !== undefined), {
    message: 'Debes indicar al menos un campo para actualizar la máquina.',
  });

// --- 3. Controladores HTTP (/api/maquinas) ---

// 3.1. listarMaquinas — Listado de máquinas (200 OK)
async function listarMaquinas(req, res, next) {
  try {
    const maquinas = await maquinaService.listarMaquinas();
    return res.status(200).json(maquinas);
  } catch (error) {
    return next(error);
  }
}

// 3.2. obtenerMaquina — Consulta individual por ID (200 OK)
async function obtenerMaquina(req, res, next) {
  try {
    const id = idParamSchema.parse(req.params.id);
    const maquina = await maquinaService.obtenerMaquinaPorId(id);
    return res.status(200).json(maquina);
  } catch (error) {
    return next(error);
  }
}

// 3.3. crearMaquina — Alta restringida a admin (201 Created)
async function crearMaquina(req, res, next) {
  try {
    const datosValidados = createMaquinaSchema.parse(req.body ?? {});
    const nuevaMaquina = await maquinaService.crearMaquina(datosValidados);
    return res.status(201).json(nuevaMaquina);
  } catch (error) {
    return next(error);
  }
}

// 3.4. actualizarMaquina — Edición restringida a admin (200 OK)
async function actualizarMaquina(req, res, next) {
  try {
    const id = idParamSchema.parse(req.params.id);
    const datosValidados = updateMaquinaSchema.parse(req.body ?? {});
    const maquinaActualizada = await maquinaService.actualizarMaquina(id, datosValidados);
    return res.status(200).json(maquinaActualizada);
  } catch (error) {
    return next(error);
  }
}

// 3.5. eliminarMaquina — Borrado restringido a admin (204 No Content)
async function eliminarMaquina(req, res, next) {
  try {
    const id = idParamSchema.parse(req.params.id);
    await maquinaService.eliminarMaquina(id);
    return res.status(204).send();
  } catch (error) {
    return next(error);
  }
}

// --- 4. Exportación del módulo ---
module.exports = {
  listarMaquinas,
  obtenerMaquina,
  crearMaquina,
  actualizarMaquina,
  eliminarMaquina,
};