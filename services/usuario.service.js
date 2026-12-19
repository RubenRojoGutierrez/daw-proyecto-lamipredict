// ============================================================
// ARCHIVO: services/usuario.service.js
// FUNCIONALIDAD: Lógica de negocio CRUD para la entidad Usuario
//   (/api/usuarios). Protege password_hash en todas las salidas
//   mediante USER_SELECT, cifra contraseñas con bcryptjs y valida
//   existencia previa (404 descriptivo) al editar o eliminar.
//
// ÍNDICE:
//   1. Importaciones, cliente Prisma y constantes
//      1.1. Dependencias y cliente ORM
//      1.2. Configuración de bcrypt y proyección segura USER_SELECT
//   2. Funciones de ayuda internas
//      2.1. normalizarEmail — Limpieza y paso a minúsculas
//      2.2. normalizarRol — Limpieza y paso a minúsculas
//   3. Operaciones CRUD sobre Usuario
//      3.1. listarUsuarios — Listado sin password_hash
//      3.2. obtenerUsuarioPorId — Consulta con error 404 explícito
//      3.3. crearUsuario — Hash bcrypt y alta con campos explícitos
//      3.4. actualizarUsuario — Verificación previa y rehash opcional
//      3.5. eliminarUsuario — Verificación previa y borrado seguro
//   4. Exportación del módulo
// ============================================================

// --- 1. Importaciones, cliente Prisma y constantes ---

// 1.1. Dependencias y cliente ORM
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const { AppError } = require('../middlewares/errorHandler');

const prisma = new PrismaClient();

// 1.2. Configuración de bcrypt y proyección segura USER_SELECT
const SALT_ROUNDS = 10;

// Proyección reutilizada en todas las operaciones para no exponer password_hash
const USER_SELECT = {
  id_usuario: true,
  nombre: true,
  email: true,
  rol: true,
};

// --- 2. Funciones de ayuda internas ---

// 2.1. normalizarEmail — Limpieza y paso a minúsculas
function normalizarEmail(email) {
  return String(email || '').trim().toLowerCase();
}

// 2.2. normalizarRol — Limpieza y paso a minúsculas
function normalizarRol(rol) {
  return String(rol || '').trim().toLowerCase();
}

// --- 3. Operaciones CRUD sobre Usuario ---

// 3.1. listarUsuarios — Listado sin password_hash
async function listarUsuarios() {
  return prisma.usuario.findMany({
    select: USER_SELECT,
    orderBy: { id_usuario: 'asc' },
  });
}

// 3.2. obtenerUsuarioPorId — Consulta con error 404 explícito
async function obtenerUsuarioPorId(id) {
  const usuario = await prisma.usuario.findUnique({
    where: { id_usuario: id },
    select: USER_SELECT,
  });

  if (!usuario) {
    throw new AppError(
      404,
      'Usuario No Encontrado',
      `No existe ningún usuario con el ID ${id}.`,
      'https://api.lamipredict.es/errors/not-found'
    );
  }

  return usuario;
}

// 3.3. crearUsuario — Hash bcrypt y alta con campos explícitos
async function crearUsuario({ nombre, email, password, rol }) {
  const password_hash = await bcrypt.hash(password, SALT_ROUNDS);

  return prisma.usuario.create({
    data: {
      nombre: String(nombre || '').trim(),
      email: normalizarEmail(email),
      password_hash,
      rol: normalizarRol(rol || 'user'),
    },
    select: USER_SELECT,
  });
}

// 3.4. actualizarUsuario — Verificación previa y rehash opcional
async function actualizarUsuario(id, datos) {
  await obtenerUsuarioPorId(id);

  const dataActualizar = {};
  if (datos.nombre !== undefined) {
    dataActualizar.nombre = String(datos.nombre).trim();
  }
  if (datos.email !== undefined) {
    dataActualizar.email = normalizarEmail(datos.email);
  }
  if (datos.rol !== undefined) {
    dataActualizar.rol = normalizarRol(datos.rol);
  }
  if (typeof datos.password === 'string' && datos.password.length > 0) {
    dataActualizar.password_hash = await bcrypt.hash(datos.password, SALT_ROUNDS);
  }

  return prisma.usuario.update({
    where: { id_usuario: id },
    data: dataActualizar,
    select: USER_SELECT,
  });
}

// 3.5. eliminarUsuario — Verificación previa y borrado seguro
async function eliminarUsuario(id) {
  await obtenerUsuarioPorId(id);

  return prisma.usuario.delete({
    where: { id_usuario: id },
    select: USER_SELECT,
  });
}

// --- 4. Exportación del módulo ---
module.exports = {
  listarUsuarios,
  obtenerUsuarioPorId,
  crearUsuario,
  actualizarUsuario,
  eliminarUsuario,
};