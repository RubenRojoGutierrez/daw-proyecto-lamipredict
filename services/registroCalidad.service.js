// ============================================================
// ARCHIVO: services/registroCalidad.service.js
// FUNCIONALIDAD: Lógica de negocio CRUD para la tabla intermedia
//   M:N RegistroCalidad (Pieza <-> Defecto). Ejecuta altas y
//   actualizaciones dentro de prisma.$transaction validando antes
//   la existencia de pieza y defecto (404 descriptivo) y devuelve
//   los registros enriquecidos con ambas entidades relacionadas.
//
// ÍNDICE:
//   1. Importaciones, cliente Prisma y proyección compartida
//      1.1. Dependencias y cliente ORM
//      1.2. INCLUDE_DETALLE_CALIDAD — Relaciones pieza y defecto
//   2. Funciones de ayuda internas
//      2.1. normalizarObservaciones — Convierte cadena vacía en null
//      2.2. validarRelacionesExistentes — Comprueba existencia de FK en transacción
//   3. Operaciones CRUD sobre RegistroCalidad (M:N)
//      3.1. listarRegistrosCalidad — Listado descendente enriquecido
//      3.2. obtenerRegistroCalidadPorId — Consulta con error 404 explícito
//      3.3. crearRegistroCalidad — Alta atómica con validación de FK
//      3.4. actualizarRegistroCalidad — Edición atómica con validación de FK
//      3.5. eliminarRegistroCalidad — Borrado tras comprobar existencia (404)
//   4. Exportación del módulo
// ============================================================

// --- 1. Importaciones, cliente Prisma y proyección compartida ---

// 1.1. Dependencias y cliente ORM
const { PrismaClient } = require('@prisma/client');
const { AppError } = require('../middlewares/errorHandler');

const prisma = new PrismaClient();

// 1.2. INCLUDE_DETALLE_CALIDAD — Relaciones pieza y defecto
const INCLUDE_DETALLE_CALIDAD = {
  pieza: {
    select: {
      id_pieza: true,
      id_usuario: true,
      programa_fabricacion: true,
      numero_carro: true,
      lote_vidrio_base: true,
      lote_pvb: true,
      timestamp: true,
    },
  },
  defecto: {
    select: {
      id_defecto: true,
      nombre: true,
      descripcion: true,
    },
  },
};

// --- 2. Funciones de ayuda internas ---

// 2.1. normalizarObservaciones — Convierte cadena vacía en null
function normalizarObservaciones(observaciones) {
  if (observaciones === undefined || observaciones === null) {
    return null;
  }
  const limpio = String(observaciones).trim();
  return limpio === '' ? null : limpio;
}

// 2.2. validarRelacionesExistentes — Comprueba existencia de FK en transacción
async function validarRelacionesExistentes(tx, idPieza, idDefecto) {
  if (idPieza !== undefined) {
    const pieza = await tx.pieza.findUnique({
      where: { id_pieza: idPieza },
      select: { id_pieza: true },
    });

    if (!pieza) {
      throw new AppError(
        404,
        'Pieza No Encontrada',
        `No existe ninguna pieza con el código ${idPieza}.`,
        'https://api.lamipredict.es/errors/not-found'
      );
    }
  }

  if (idDefecto !== undefined) {
    const defecto = await tx.defecto.findUnique({
      where: { id_defecto: idDefecto },
      select: { id_defecto: true },
    });

    if (!defecto) {
      throw new AppError(
        404,
        'Defecto No Encontrado',
        `No existe ningún tipo de defecto con el ID ${idDefecto}.`,
        'https://api.lamipredict.es/errors/not-found'
      );
    }
  }
}

// --- 3. Operaciones CRUD sobre RegistroCalidad (M:N) ---

// 3.1. listarRegistrosCalidad — Listado descendente enriquecido
async function listarRegistrosCalidad() {
  return prisma.registroCalidad.findMany({
    orderBy: { id_registro: 'desc' },
    include: INCLUDE_DETALLE_CALIDAD,
  });
}

// 3.2. obtenerRegistroCalidadPorId — Consulta con error 404 explícito
async function obtenerRegistroCalidadPorId(id) {
  const registro = await prisma.registroCalidad.findUnique({
    where: { id_registro: id },
    include: INCLUDE_DETALLE_CALIDAD,
  });

  if (!registro) {
    throw new AppError(
      404,
      'Registro de Calidad No Encontrado',
      `No existe ningún registro de calidad con el ID ${id}.`,
      'https://api.lamipredict.es/errors/not-found'
    );
  }

  return registro;
}

// 3.3. crearRegistroCalidad — Alta atómica con validación de FK
async function crearRegistroCalidad(datos) {
  return prisma.$transaction(async (tx) => {
    await validarRelacionesExistentes(tx, datos.id_pieza, datos.id_defecto);

    return tx.registroCalidad.create({
      data: {
        id_pieza: datos.id_pieza,
        id_defecto: datos.id_defecto,
        gravedad: datos.gravedad,
        observaciones: normalizarObservaciones(datos.observaciones),
      },
      include: INCLUDE_DETALLE_CALIDAD,
    });
  });
}

// 3.4. actualizarRegistroCalidad — Edición atómica con validación de FK
async function actualizarRegistroCalidad(id, datos) {
  return prisma.$transaction(async (tx) => {
    const existente = await tx.registroCalidad.findUnique({
      where: { id_registro: id },
      select: { id_registro: true },
    });

    if (!existente) {
      throw new AppError(
        404,
        'Registro de Calidad No Encontrado',
        `No existe ningún registro de calidad con el ID ${id}.`,
        'https://api.lamipredict.es/errors/not-found'
      );
    }

    await validarRelacionesExistentes(tx, datos.id_pieza, datos.id_defecto);

    const dataActualizar = {};
    if (datos.id_pieza !== undefined) dataActualizar.id_pieza = datos.id_pieza;
    if (datos.id_defecto !== undefined) dataActualizar.id_defecto = datos.id_defecto;
    if (datos.gravedad !== undefined) dataActualizar.gravedad = datos.gravedad;
    if (datos.observaciones !== undefined) {
      dataActualizar.observaciones = normalizarObservaciones(datos.observaciones);
    }

    return tx.registroCalidad.update({
      where: { id_registro: id },
      data: dataActualizar,
      include: INCLUDE_DETALLE_CALIDAD,
    });
  });
}

// 3.5. eliminarRegistroCalidad — Borrado tras comprobar existencia (404)
async function eliminarRegistroCalidad(id) {
  await obtenerRegistroCalidadPorId(id);

  await prisma.registroCalidad.delete({
    where: { id_registro: id },
  });
}

// --- 4. Exportación del módulo ---
module.exports = {
  listarRegistrosCalidad,
  obtenerRegistroCalidadPorId,
  crearRegistroCalidad,
  actualizarRegistroCalidad,
  eliminarRegistroCalidad,
};