
// ============================================================
// ARCHIVO: controllers/usuario.controller.js
// FUNCIONALIDAD: Gestiona el CRUD HTTP de usuarios (/api/usuarios),
//   reservado al rol "admin" desde su enrutador. Valida parámetros,
//   email normalizado, contraseña y rol con Zod antes de delegar
//   en usuario.service.js.
//
// ÍNDICE:
//   1. Importaciones y dependencias
//   2. Utilidades y esquemas de validación (Zod)
//      2.1. enteroPositivo — Conversión segura a entero positivo
//      2.2. idParamSchema — Validación del parámetro numérico :id
//      2.3. emailSchema — Limpieza y paso a minúsculas
//      2.4. rolSchema — Normalización y dominio ("admin" | "user")
//      2.5. createUsuarioSchema — Alta con rol por defecto "user"
//      2.6. updateUsuarioSchema — Edición parcial sin .default() en rol
//   3. Controladores HTTP (/api/usuarios)
//      3.1. listarUsuarios — Listado de cuentas (200 OK)
//      3.2. obtenerUsuario — Consulta individual por ID (200 OK)
//      3.3. crearUsuario — Alta administrativa (201 Created)
//      3.4. actualizarUsuario — Edición parcial (200 OK)
//      3.5. eliminarUsuario — Borrado de cuenta (204 No Content)
//   4. Exportación del módulo
// ============================================================

// --- 1. Importaciones y dependencias ---
const { z } = require('zod');
const usuarioService = require('../services/usuario.service');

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
const idParamSchema = enteroPositivo('El ID de usuario debe ser un entero positivo.');

// 2.3. emailSchema — Limpieza y paso a minúsculas
const emailSchema = z
  .string()
  .trim()
  .email('El formato del email no es válido.')
  .transform((val) => val.toLowerCase());

// 2.4. rolSchema — Normalización y dominio ("admin" | "user")
const ROLES_VALIDOS = ['admin', 'user'];

const rolSchema = z.preprocess(
  (val) => (typeof val === 'string' ? val.trim().toLowerCase() : val),
  z.string().refine((val) => ROLES_VALIDOS.includes(val), {
    message: 'El rol debe ser "admin" o "user".',
  })
);

// 2.5. createUsuarioSchema — Alta con rol por defecto "user"
// (No se recorta password para respetar espacios intencionales)
const createUsuarioSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(2, 'El nombre debe tener al menos 2 caracteres.')
    .max(100, 'El nombre no puede superar los 100 caracteres.'),
  email: emailSchema,
  password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres.'),
  rol: rolSchema.default('user'),
});

// 2.6. updateUsuarioSchema — Edición parcial sin .default() en rol
// (Definido aparte de createUsuarioSchema para evitar que un PATCH/PUT sin rol degrade un admin a "user")
const updateUsuarioSchema = z
  .object({
    nombre: z
      .string()
      .trim()
      .min(2, 'El nombre debe tener al menos 2 caracteres.')
      .max(100, 'El nombre no puede superar los 100 caracteres.')
      .optional(),
    email: emailSchema.optional(),
    password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres.').optional(),
    rol: rolSchema.optional(),
  })
  .refine((data) => Object.values(data).some((val) => val !== undefined), {
    message: 'Debes indicar al menos un campo para actualizar el usuario.',
  });

// --- 3. Controladores HTTP (/api/usuarios) ---

// 3.1. listarUsuarios — Listado de cuentas (200 OK)
async function listarUsuarios(req, res, next) {
  try {
    const usuarios = await usuarioService.listarUsuarios();
    return res.status(200).json(usuarios);
  } catch (error) {
    return next(error);
  }
}

// 3.2. obtenerUsuario — Consulta individual por ID (200 OK)
async function obtenerUsuario(req, res, next) {
  try {
    const id = idParamSchema.parse(req.params.id);
    const usuario = await usuarioService.obtenerUsuarioPorId(id);
    return res.status(200).json(usuario);
  } catch (error) {
    return next(error);
  }
}

// 3.3. crearUsuario — Alta administrativa (201 Created)
async function crearUsuario(req, res, next) {
  try {
    const datosValidados = createUsuarioSchema.parse(req.body ?? {});
    const nuevoUsuario = await usuarioService.crearUsuario(datosValidados);
    return res.status(201).json(nuevoUsuario);
  } catch (error) {
    return next(error);
  }
}

// 3.4. actualizarUsuario — Edición parcial (200 OK)
async function actualizarUsuario(req, res, next) {
  try {
    const id = idParamSchema.parse(req.params.id);
    const datosValidados = updateUsuarioSchema.parse(req.body ?? {});
    const usuarioActualizado = await usuarioService.actualizarUsuario(id, datosValidados);
    return res.status(200).json(usuarioActualizado);
  } catch (error) {
    return next(error);
  }
}

// 3.5. eliminarUsuario — Borrado de cuenta (204 No Content)
async function eliminarUsuario(req, res, next) {
  try {
    const id = idParamSchema.parse(req.params.id);
    await usuarioService.eliminarUsuario(id);
    return res.status(204).send();
  } catch (error) {
    return next(error);
  }
}

// --- 4. Exportación del módulo ---
module.exports = {
  listarUsuarios,
  obtenerUsuario,
  crearUsuario,
  actualizarUsuario,
  eliminarUsuario,
};