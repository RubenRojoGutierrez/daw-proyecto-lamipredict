// ============================================================
// ARCHIVO: services/maquina.service.js
// FUNCIONALIDAD: Lógica de negocio CRUD para el catálogo de
//   máquinas y estaciones de planta (/api/maquinas), con
//   asignación explícita de campos y errores 404 descriptivos.
//
// ÍNDICE:
//   1. Importaciones y cliente Prisma
//   2. Operaciones CRUD sobre Maquina
//      2.1. listarMaquinas — Listado ordenado por ID
//      2.2. obtenerMaquinaPorId — Consulta con error 404 explícito
//      2.3. crearMaquina — Alta con campos explícitos y trim
//      2.4. actualizarMaquina — Verificación previa y edición explícita
//      2.5. eliminarMaquina — Verificación previa y borrado
//   3. Exportación del módulo
// ============================================================

// --- 1. Importaciones y cliente Prisma ---
const { PrismaClient } = require('@prisma/client');
const { AppError } = require('../middlewares/errorHandler');

const prisma = new PrismaClient();

// --- 2. Operaciones CRUD sobre Maquina ---

// 2.1. listarMaquinas — Listado ordenado por ID
async function listarMaquinas() {
  return prisma.maquina.findMany({
    orderBy: { id_maquina: 'asc' },
  });
}

// 2.2. obtenerMaquinaPorId — Consulta con error 404 explícito
async function obtenerMaquinaPorId(id) {
  const maquina = await prisma.maquina.findUnique({
    where: { id_maquina: id },
  });

  if (!maquina) {
    throw new AppError(
      404,
      'Máquina No Encontrada',
      `No existe ninguna máquina con el ID ${id}.`,
      'https://api.lamipredict.es/errors/not-found'
    );
  }

  return maquina;
}

// 2.3. crearMaquina — Alta con campos explícitos y trim
async function crearMaquina(datos) {
  return prisma.maquina.create({
    data: {
      nombre: String(datos.nombre).trim(),
      seccion: String(datos.seccion).trim(),
    },
  });
}

// 2.4. actualizarMaquina — Verificación previa y edición explícita
async function actualizarMaquina(id, datos) {
  await obtenerMaquinaPorId(id);

  const dataActualizar = {};
  if (datos.nombre !== undefined) {
    dataActualizar.nombre = String(datos.nombre).trim();
  }
  if (datos.seccion !== undefined) {
    dataActualizar.seccion = String(datos.seccion).trim();
  }

  return prisma.maquina.update({
    where: { id_maquina: id },
    data: dataActualizar,
  });
}

// 2.5. eliminarMaquina — Verificación previa y borrado
async function eliminarMaquina(id) {
  await obtenerMaquinaPorId(id);

  return prisma.maquina.delete({
    where: { id_maquina: id },
  });
}

// --- 3. Exportación del módulo ---
module.exports = {
  listarMaquinas,
  obtenerMaquinaPorId,
  crearMaquina,
  actualizarMaquina,
  eliminarMaquina,
};