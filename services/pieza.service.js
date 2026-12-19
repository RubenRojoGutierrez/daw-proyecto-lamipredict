// ============================================================
// ARCHIVO: services/pieza.service.js
// FUNCIONALIDAD: Lógica de negocio CRUD para la entidad Pieza.
//   Aplica control de propiedad Anti-BOLA (solo propietario o rol
//   admin), asigna id_usuario desde el JWT y devuelve el detalle
//   enriquecido con usuario y registros de calidad M:N (defecto).
//
// ÍNDICE:
//   1. Importaciones, cliente Prisma y proyección compartida
//      1.1. Dependencias y cliente ORM
//      1.2. INCLUDE_DETALLE_PIEZA — Relaciones incluidas sin datos sensibles
//   2. Funciones de ayuda de autorización (Anti-BOLA)
//      2.1. esAdmin — Comprobación de rol sin sensibilidad a mayúsculas
//      2.2. validarUsuarioActual — Asegura presencia de req.user
//      2.3. verificarPropiedad — Restringe acceso a dueño o admin (403)
//   3. Operaciones CRUD sobre Pieza
//      3.1. listarPiezas — Listado global (admin) o propio (user)
//      3.2. obtenerPiezaPorId — Consulta con verificación 404 y 403
//      3.3. crearPieza — Alta asignando id_usuario desde JWT
//      3.4. actualizarPieza — Edición explícita tras verificar propiedad
//      3.5. eliminarPieza — Borrado tras verificar propiedad
//   4. Exportación del módulo
// ============================================================

// --- 1. Importaciones, cliente Prisma y proyección compartida ---

// 1.1. Dependencias y cliente ORM
const { PrismaClient } = require('@prisma/client');
const { AppError } = require('../middlewares/errorHandler');

const prisma = new PrismaClient();

// 1.2. INCLUDE_DETALLE_PIEZA — Relaciones incluidas sin datos sensibles
const INCLUDE_DETALLE_PIEZA = {
  usuario: {
    select: {
      id_usuario: true,
      nombre: true,
      email: true,
    },
  },
  registros_calidad: {
    orderBy: { id_registro: 'desc' },
    include: {
      defecto: {
        select: {
          id_defecto: true,
          nombre: true,
          descripcion: true,
        },
      },
    },
  },
};

// --- 2. Funciones de ayuda de autorización (Anti-BOLA) ---

// 2.1. esAdmin — Comprobación de rol sin sensibilidad a mayúsculas
function esAdmin(usuarioActual) {
  return String(usuarioActual?.rol || '').trim().toLowerCase() === 'admin';
}

// 2.2. validarUsuarioActual — Asegura presencia de req.user
function validarUsuarioActual(usuarioActual) {
  if (!usuarioActual || !usuarioActual.id_usuario) {
    throw new AppError(
      401,
      'No Autenticado',
      'Debes iniciar sesión para acceder a las piezas.',
      'https://api.lamipredict.es/errors/unauthorized'
    );
  }
}

// 2.3. verificarPropiedad — Restringe acceso a dueño o admin (403)
function verificarPropiedad(pieza, usuarioActual) {
  if (pieza.id_usuario !== usuarioActual.id_usuario && !esAdmin(usuarioActual)) {
    throw new AppError(
      403,
      'Acceso Denegado',
      'No tienes permiso para acceder o modificar una pieza que pertenece a otro operario.',
      'https://api.lamipredict.es/errors/forbidden'
    );
  }
}

// --- 3. Operaciones CRUD sobre Pieza ---

// 3.1. listarPiezas — Listado global (admin) o propio (user)
async function listarPiezas(usuarioActual) {
  validarUsuarioActual(usuarioActual);

  const filtro = esAdmin(usuarioActual)
    ? {}
    : { id_usuario: usuarioActual.id_usuario };

  return prisma.pieza.findMany({
    where: filtro,
    orderBy: { timestamp: 'desc' },
    include: INCLUDE_DETALLE_PIEZA,
  });
}

// 3.2. obtenerPiezaPorId — Consulta con verificación 404 y 403
async function obtenerPiezaPorId(id_pieza, usuarioActual) {
  validarUsuarioActual(usuarioActual);

  const pieza = await prisma.pieza.findUnique({
    where: { id_pieza },
    include: INCLUDE_DETALLE_PIEZA,
  });

  if (!pieza) {
    throw new AppError(
      404,
      'Pieza No Encontrada',
      `No existe ninguna pieza con el código ${id_pieza}.`,
      'https://api.lamipredict.es/errors/not-found'
    );
  }

  verificarPropiedad(pieza, usuarioActual);
  return pieza;
}

// 3.3. crearPieza — Alta asignando id_usuario desde JWT
async function crearPieza(datos, usuarioActual) {
  validarUsuarioActual(usuarioActual);

  // Asignación explícita de campos; id_usuario procede del token JWT
  return prisma.pieza.create({
    data: {
      id_pieza: datos.id_pieza,
      programa_fabricacion: datos.programa_fabricacion,
      numero_carro: datos.numero_carro,
      lote_vidrio_base: datos.lote_vidrio_base,
      lote_pvb: datos.lote_pvb,
      id_usuario: usuarioActual.id_usuario,
    },
    include: INCLUDE_DETALLE_PIEZA,
  });
}

// 3.4. actualizarPieza — Edición explícita tras verificar propiedad
async function actualizarPieza(id_pieza, datos, usuarioActual) {
  await obtenerPiezaPorId(id_pieza, usuarioActual);

  const dataActualizar = {};
  if (datos.programa_fabricacion !== undefined) {
    dataActualizar.programa_fabricacion = datos.programa_fabricacion;
  }
  if (datos.numero_carro !== undefined) {
    dataActualizar.numero_carro = datos.numero_carro;
  }
  if (datos.lote_vidrio_base !== undefined) {
    dataActualizar.lote_vidrio_base = datos.lote_vidrio_base;
  }
  if (datos.lote_pvb !== undefined) {
    dataActualizar.lote_pvb = datos.lote_pvb;
  }

  return prisma.pieza.update({
    where: { id_pieza },
    data: dataActualizar,
    include: INCLUDE_DETALLE_PIEZA,
  });
}

// 3.5. eliminarPieza — Borrado tras verificar propiedad
async function eliminarPieza(id_pieza, usuarioActual) {
  await obtenerPiezaPorId(id_pieza, usuarioActual);

  await prisma.pieza.delete({
    where: { id_pieza },
  });
}

// --- 4. Exportación del módulo ---
module.exports = {
  listarPiezas,
  obtenerPiezaPorId,
  crearPieza,
  actualizarPieza,
  eliminarPieza,
};