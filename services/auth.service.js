// ============================================================
// ARCHIVO: services/auth.service.js
// FUNCIONALIDAD: Lógica de negocio de autenticación con Prisma,
//   bcryptjs y jsonwebtoken. Gestiona el registro público (rol
//   fijo "user", sin exponer password_hash) y el inicio de sesión
//   emitiendo un token JWT firmado con HS256 (expiración 2h).
//
// ÍNDICE:
//   1. Importaciones, cliente Prisma y constantes de seguridad
//      1.1. Dependencias y cliente ORM
//      1.2. Configuración de bcrypt, JWT y hash dummy anti-enumeración
//   2. Funciones de ayuda internas
//      2.1. normalizarEmail — Limpieza y paso a minúsculas
//      2.2. verificarSecretoJWT — Validación de JWT_SECRET en entorno
//   3. Operaciones de servicio
//      3.1. registrarUsuario — Hash bcrypt y alta con rol estándar "user"
//      3.2. loginUsuario — Verificación de credenciales y firma de JWT
//   4. Exportación del módulo
// ============================================================

// --- 1. Importaciones, cliente Prisma y constantes de seguridad ---

// 1.1. Dependencias y cliente ORM
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { AppError } = require('../middlewares/errorHandler');

const prisma = new PrismaClient();

// 1.2. Configuración de bcrypt, JWT y hash dummy anti-enumeración
const BCRYPT_SALT_ROUNDS = 10;
const JWT_EXPIRES_IN = '2h';
const JWT_ALGORITHM = 'HS256';
const DUMMY_PASSWORD_HASH =
  '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';

// --- 2. Funciones de ayuda internas ---

// 2.1. normalizarEmail — Limpieza y paso a minúsculas
function normalizarEmail(email) {
  return String(email || '').trim().toLowerCase();
}

// 2.2. verificarSecretoJWT — Validación de JWT_SECRET en entorno
function verificarSecretoJWT() {
  if (!process.env.JWT_SECRET) {
    throw new AppError(
      500,
      'Error de Configuración de Seguridad',
      'La clave JWT_SECRET no está configurada en el servidor.',
      'https://api.lamipredict.es/errors/server-misconfiguration'
    );
  }
}

// --- 3. Operaciones de servicio ---

// 3.1. registrarUsuario — Hash bcrypt y alta con rol estándar "user"
async function registrarUsuario({ nombre, email, password }) {
  const emailNormalizado = normalizarEmail(email);
  const password_hash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

  // Si el email ya existe, Prisma lanza P2002 (errorHandler lo traduce a 409)
  // El bloque select impide que password_hash salga en la respuesta HTTP
  return prisma.usuario.create({
    data: {
      nombre: String(nombre || '').trim(),
      email: emailNormalizado,
      password_hash,
      rol: 'user',
    },
    select: {
      id_usuario: true,
      nombre: true,
      email: true,
      rol: true,
    },
  });
}

// 3.2. loginUsuario — Verificación de credenciales y firma de JWT
async function loginUsuario({ email, password }) {
  verificarSecretoJWT();

  const emailNormalizado = normalizarEmail(email);
  const usuario = await prisma.usuario.findUnique({
    where: { email: emailNormalizado },
  });

  // Se ejecuta bcrypt.compare incluso si no existe el usuario para reducir diferencias de tiempo
  const hashAComparar = usuario ? usuario.password_hash : DUMMY_PASSWORD_HASH;
  const passwordValida = await bcrypt.compare(password, hashAComparar);

  if (!usuario || !passwordValida) {
    throw new AppError(
      401,
      'Credenciales Inválidas',
      'El correo electrónico o la contraseña son incorrectos.',
      'https://api.lamipredict.es/errors/invalid-credentials'
    );
  }

  const token = jwt.sign(
    {
      id_usuario: usuario.id_usuario,
      email: usuario.email,
      rol: usuario.rol,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: JWT_EXPIRES_IN,
      algorithm: JWT_ALGORITHM,
    }
  );

  return {
    token,
    usuario: {
      id_usuario: usuario.id_usuario,
      nombre: usuario.nombre,
      email: usuario.email,
      rol: usuario.rol,
    },
  };
}

// --- 4. Exportación del módulo ---
module.exports = { registrarUsuario, loginUsuario };