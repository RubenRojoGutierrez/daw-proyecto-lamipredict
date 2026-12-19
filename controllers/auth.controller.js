// ============================================================
// ARCHIVO: controllers/auth.controller.js
// FUNCIONALIDAD: Gestiona las peticiones HTTP de autenticación
//   (/api/auth): valida los cuerpos de entrada con Zod y delega
//   la lógica de registro y login en auth.service.js.
//
// ÍNDICE:
//   1. Importaciones y dependencias
//   2. Esquemas de validación (Zod)
//      2.1. registerSchema — Registro público (sin campo "rol")
//      2.2. loginSchema — Credenciales de inicio de sesión
//   3. Controladores HTTP (/api/auth)
//      3.1. register — Alta de usuario (201 Created)
//      3.2. login — Autenticación y emisión de JWT (200 OK)
//   4. Exportación del módulo
// ============================================================

// --- 1. Importaciones y dependencias ---
const { z } = require('zod');
const authService = require('../services/auth.service');

// --- 2. Esquemas de validación (Zod) ---

// 2.1. registerSchema — Registro público (sin campo "rol")
const registerSchema = z.object({
  nombre: z.string().trim().min(2, 'El nombre debe tener al menos 2 caracteres.'),
  email: z
    .string()
    .trim()
    .email('Debe ser un correo electrónico válido.')
    .transform((val) => val.toLowerCase()),
  password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres.'),
});

// 2.2. loginSchema — Credenciales de inicio de sesión
// (No se recorta password para respetar espacios intencionales)
const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email('Debe ser un correo electrónico válido.')
    .transform((val) => val.toLowerCase()),
  password: z.string().min(1, 'La contraseña es obligatoria.'),
});

// --- 3. Controladores HTTP (/api/auth) ---

// 3.1. register — Alta de usuario (201 Created)
async function register(req, res, next) {
  try {
    const datosValidados = registerSchema.parse(req.body ?? {});
    const nuevoUsuario = await authService.registrarUsuario(datosValidados);
    return res.status(201).json(nuevoUsuario);
  } catch (error) {
    return next(error);
  }
}

// 3.2. login — Autenticación y emisión de JWT (200 OK)
async function login(req, res, next) {
  try {
    const datosValidados = loginSchema.parse(req.body ?? {});
    const resultado = await authService.loginUsuario(datosValidados);
    return res.status(200).json(resultado);
  } catch (error) {
    return next(error);
  }
}

// --- 4. Exportación del módulo ---
module.exports = { register, login };