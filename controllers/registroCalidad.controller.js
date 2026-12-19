// ============================================================
// ARCHIVO: controllers/registroCalidad.controller.js
// FUNCIONALIDAD: Gestiona el CRUD HTTP de la tabla intermedia M:N
//   RegistroCalidad (Pieza <-> Defecto) en /api/calidad, validando
//   con Zod códigos de pieza String, IDs numéricos y gravedad cerrada.
//
// ÍNDICE:
//   1. Importaciones y dependencias
//   2. Utilidades y esquemas de validación (Zod)
//      2.1. enteroPositivo — Conversión segura a entero positivo
//      2.2. gravedadSchema — Normalización y dominio (BAJA | MEDIA | CRITICA)
//      2.3. idParamSchema — Validación del parámetro numérico :id
//      2.4. createRegistroCalidadSchema — Alta M:N (id_pieza como String)
//      2.5. updateRegistroCalidadSchema — Edición parcial (mínimo un campo)
//   3. Controladores HTTP (/api/calidad)
//      3.1. listarRegistrosCalidad — Listado de inspecciones (200 OK)
//      3.2. obtenerRegistroCalidad — Consulta individual por ID (200 OK)
//      3.3. crearRegistroCalidad — Alta de incidencia M:N (201 Created)
//      3.4. actualizarRegistroCalidad — Edición restringida a admin (200 OK)
//      3.5. eliminarRegistroCalidad — Borrado restringido a admin (204 No Content)
//   4. Exportación del módulo
// ============================================================

// --- 1. Importaciones y dependencias ---
const { z } = require('zod');
const registroCalidadService = require('../services/registroCalidad.service');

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

// 2.2. gravedadSchema — Normalización y dominio (BAJA | MEDIA | CRITICA)
// (Elimina tildes y pasa a mayúsculas, p. ej. "Crítica" -> "CRITICA")
const GRAVEDADES_VALIDAS = ['BAJA', 'MEDIA', 'CRITICA'];

const gravedadSchema = z.preprocess(
  (valor) =>
    typeof valor === 'string'
      ? valor
          .trim()
          .toUpperCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
      : valor,
  z.string().refine((val) => GRAVEDADES_VALIDAS.includes(val), {
    message: 'La gravedad debe ser BAJA, MEDIA o CRITICA.',
  })
);

// 2.3. idParamSchema — Validación del parámetro numérico :id
const idParamSchema = enteroPositivo('El ID del registro debe ser un entero positivo.');

// 2.4. createRegistroCalidadSchema — Alta M:N (id_pieza como String)
const createRegistroCalidadSchema = z.object({
  id_pieza: z.string().trim().min(1, 'El código de la pieza es obligatorio.'),
  id_defecto: enteroPositivo('El ID del defecto debe ser un entero positivo.'),
  gravedad: gravedadSchema,
  observaciones: z
    .string()
    .trim()
    .max(500, 'Las observaciones no pueden superar los 500 caracteres.')
    .optional()
    .nullable(),
});

// 2.5. updateRegistroCalidadSchema — Edición parcial (mínimo un campo)
const updateRegistroCalidadSchema = createRegistroCalidadSchema
  .partial()
  .refine((data) => Object.values(data).some((val) => val !== undefined), {
    message: 'Debes indicar al menos un campo para actualizar el registro de calidad.',
  });

// --- 3. Controladores HTTP (/api/calidad) ---

// 3.1. listarRegistrosCalidad — Listado de inspecciones (200 OK)
async function listarRegistrosCalidad(req, res, next) {
  try {
    const registros = await registroCalidadService.listarRegistrosCalidad();
    return res.status(200).json(registros);
  } catch (error) {
    return next(error);
  }
}

// 3.2. obtenerRegistroCalidad — Consulta individual por ID (200 OK)
async function obtenerRegistroCalidad(req, res, next) {
  try {
    const id = idParamSchema.parse(req.params.id);
    const registro = await registroCalidadService.obtenerRegistroCalidadPorId(id);
    return res.status(200).json(registro);
  } catch (error) {
    return next(error);
  }
}

// 3.3. crearRegistroCalidad — Alta de incidencia M:N (201 Created)
async function crearRegistroCalidad(req, res, next) {
  try {
    const datosValidados = createRegistroCalidadSchema.parse(req.body ?? {});
    const nuevoRegistro = await registroCalidadService.crearRegistroCalidad(datosValidados);
    return res.status(201).json(nuevoRegistro);
  } catch (error) {
    return next(error);
  }
}

// 3.4. actualizarRegistroCalidad — Edición restringida a admin (200 OK)
async function actualizarRegistroCalidad(req, res, next) {
  try {
    const id = idParamSchema.parse(req.params.id);
    const datosValidados = updateRegistroCalidadSchema.parse(req.body ?? {});
    const registroActualizado = await registroCalidadService.actualizarRegistroCalidad(id, datosValidados);
    return res.status(200).json(registroActualizado);
  } catch (error) {
    return next(error);
  }
}

// 3.5. eliminarRegistroCalidad — Borrado restringido a admin (204 No Content)
async function eliminarRegistroCalidad(req, res, next) {
  try {
    const id = idParamSchema.parse(req.params.id);
    await registroCalidadService.eliminarRegistroCalidad(id);
    return res.status(204).send();
  } catch (error) {
    return next(error);
  }
}

// --- 4. Exportación del módulo ---
module.exports = {
  listarRegistrosCalidad,
  obtenerRegistroCalidad,
  crearRegistroCalidad,
  actualizarRegistroCalidad,
  eliminarRegistroCalidad,
};