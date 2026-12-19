// ============================================================
// ARCHIVO: services/defecto.service.js
// FUNCIONALIDAD: Lógica de negocio CRUD para el catálogo maestro
//   de tipos de defecto (/api/defectos), con asignación explícita
//   de campos y errores 404 descriptivos.
//
// ÍNDICE:
//   1. Importaciones y cliente Prisma
//   2. Operaciones CRUD sobre Defecto
//      2.1. listarDefectos — Listado ordenado por ID
//      2.2. obtenerDefectoPorId — Consulta con error 404 explícito
//      2.3. crearDefecto — Alta con campos explícitos y trim
//      2.4. actualizarDefecto — Verificación previa y edición explícita
//      2.5. eliminarDefecto — Verificación previa y borrado
//   3. Exportación del módulo
// ============================================================

// --- 1. Importaciones y cliente Prisma ---
const { PrismaClient } = require('@prisma/client');
const { AppError } = require('../middlewares/errorHandler');

const prisma = new PrismaClient();

// --- 2. Operaciones CRUD sobre Defecto ---

// 2.1. listarDefectos — Listado ordenado por ID
async function listarDefectos() {
  return prisma.defecto.findMany({
    orderBy: { id_defecto: 'asc' },
  });
}

// 2.2. obtenerDefectoPorId — Consulta con error 404 explícito
async function obtenerDefectoPorId(id) {
  const defecto = await prisma.defecto.findUnique({
    where: { id_defecto: id },
  });

  if (!defecto) {
    throw new AppError(
      404,
      'Defecto No Encontrado',
      `No existe ningún tipo de defecto con el ID ${id}.`,
      'https://api.lamipredict.es/errors/not-found'
    );
  }

  return defecto;
}

// 2.3. crearDefecto — Alta con campos explícitos y trim
async function crearDefecto(datos) {
  return prisma.defecto.create({
    data: {
      nombre: String(datos.nombre).trim(),
      descripcion: String(datos.descripcion).trim(),
    },
  });
}

// 2.4. actualizarDefecto — Verificación previa y edición explícita
async function actualizarDefecto(id, datos) {
  await obtenerDefectoPorId(id);

  const dataActualizar = {};
  if (datos.nombre !== undefined) {
    dataActualizar.nombre = String(datos.nombre).trim();
  }
  if (datos.descripcion !== undefined) {
    dataActualizar.descripcion = String(datos.descripcion).trim();
  }

  return prisma.defecto.update({
    where: { id_defecto: id },
    data: dataActualizar,
  });
}

// 2.5. eliminarDefecto — Verificación previa y borrado
async function eliminarDefecto(id) {
  await obtenerDefectoPorId(id);

  return prisma.defecto.delete({
    where: { id_defecto: id },
  });
}

// --- 3. Exportación del módulo ---
module.exports = {
  listarDefectos,
  obtenerDefectoPorId,
  crearDefecto,
  actualizarDefecto,
  eliminarDefecto,
};