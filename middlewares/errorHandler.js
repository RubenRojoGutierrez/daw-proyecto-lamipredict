// ============================================================
// 1. CLASE DE ERROR DE DOMINIO (COMPATIBLE CON RFC 9457)
// ============================================================

// 1.1. Error operacional tipado con metadatos Problem Details
class AppError extends Error {
  constructor(status, title, detail, type = 'about:blank', errors = undefined) {
    super(detail);
    this.name = 'AppError';
    this.status = status;
    this.title = title;
    this.detail = detail;
    this.type = type;
    this.errors = errors;

    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
  }
}

// ============================================================
// 2. TRADUCTORES DE ERRORES CONOCIDOS
// ============================================================

// 2.1. Normaliza errores de validación Zod a 422 campo a campo
function mapearErrorZod(err) {
  const listaErrores = err.issues || err.errors || [];
  return {
    status: 422,
    title: 'Error de Validación de Parámetros',
    detail: 'Uno o más campos no cumplen las reglas de validación.',
    type: 'https://api.lamipredict.es/errors/validation-failed',
    errors: listaErrores.map((e) => ({
      field: Array.isArray(e.path) && e.path.length > 0 ? e.path.join('.') : 'general',
      message: e.message,
    })),
  };
}

// 2.2. Normaliza errores conocidos de Prisma sin exponer trazas SQL
function mapearErrorPrisma(err) {
  if (err.code === 'P2002') {
    const target = err.meta?.target;
    const campo = Array.isArray(target) ? target.join(', ') : target;
    return {
      status: 409,
      title: 'Conflicto de Unicidad',
      detail: campo
        ? `Ya existe un registro con el mismo valor en: ${campo}.`
        : 'Ya existe un registro con ese valor único.',
      type: 'https://api.lamipredict.es/errors/conflict',
    };
  }

  if (err.code === 'P2025') {
    return {
      status: 404,
      title: 'Recurso No Encontrado',
      detail: 'El recurso solicitado no existe.',
      type: 'https://api.lamipredict.es/errors/not-found',
    };
  }

  if (err.code === 'P2003') {
    return {
      status: 409,
      title: 'Conflicto de Integridad Referencial',
      detail: 'La operación infringe una relación con otro registro existente o inexistente.',
      type: 'https://api.lamipredict.es/errors/foreign-key-conflict',
    };
  }

  if (err.code === 'P2014') {
    return {
      status: 409,
      title: 'Violación de Relación Obligatoria',
      detail: 'No se puede completar el cambio porque rompería una relación obligatoria.',
      type: 'https://api.lamipredict.es/errors/relation-violation',
    };
  }

  if (err.code === 'P2000') {
    return {
      status: 400,
      title: 'Valor Demasiado Largo',
      detail: 'Uno de los campos supera la longitud máxima permitida.',
      type: 'https://api.lamipredict.es/errors/value-too-long',
    };
  }

  return null;
}

// ============================================================
// 3. MIDDLEWARE GLOBAL DE ERRORES (RFC 9457)
// ============================================================

// 3.1. Punto central de serialización de errores HTTP
function errorHandler(err, req, res, next) {
  // 3.1.1. Evita escribir dos veces si la cabecera ya se envió
  if (res.headersSent) {
    return next(err);
  }

  // 3.1.2. Valores base por defecto (500 si el error no está controlado)
  let status = err.status || 500;
  let title = err.title || 'Error Interno del Servidor';
  let detail = err.detail || 'Ha ocurrido un error inesperado en el servidor.';
  let type = err.type || 'https://api.lamipredict.es/errors/internal-error';
  let errors = err.errors;

  // 3.2. Clasificación por tipo de excepción
  if (err.name === 'ZodError') {
    ({ status, title, detail, type, errors } = mapearErrorZod(err));
  } else if (err.code && String(err.code).startsWith('P')) {
    const mapeado = mapearErrorPrisma(err);
    if (mapeado) {
      ({ status, title, detail, type } = mapeado);
    }
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    title = 'Petición Malformada';
    detail = 'El cuerpo JSON de la petición no es válido.';
    type = 'https://api.lamipredict.es/errors/bad-request';
  } else if (err.type === 'entity.too.large') {
    status = 413;
    title: 'Carga Demasiado Grande';
    title = 'Carga Demasiado Grande';
    detail = 'El cuerpo de la petición supera el tamaño máximo permitido (1 MB).';
    type = 'https://api.lamipredict.es/errors/payload-too-large';
  } else if (err.name === 'TokenExpiredError') {
    status = 401;
    title = 'Sesión Expirada';
    detail = 'El token JWT ha caducado. Inicia sesión de nuevo.';
    type = 'https://api.lamipredict.es/errors/token-expired';
  } else if (err.name === 'JsonWebTokenError' || err.name === 'NotBeforeError') {
    status = 401;
    title = 'Token Inválido';
    detail = 'El token JWT proporcionado no es válido.';
    type = 'https://api.lamipredict.es/errors/invalid-token';
  }

  // 3.3. Registro diferenciado en logs (stack completo solo para fallos >= 500)
  if (status >= 500) {
    console.error(`[ERROR ${status}] ${req.method} ${req.originalUrl}:`, err);
  } else {
    console.warn(`[HTTP ${status}] ${req.method} ${req.originalUrl} -> ${title}: ${detail}`);
  }

  // 3.4. Construcción del objeto Problem Details (RFC 9457)
  const problem = {
    type,
    title,
    status,
    detail,
    instance: req.originalUrl,
    timestamp: new Date().toISOString(),
  };

  if (errors !== undefined) {
    problem.errors = errors;
  }

  // 3.5. Respuesta con cabecera oficial application/problem+json
  res.set('Content-Type', 'application/problem+json; charset=utf-8');
  return res.status(status).json(problem);
}

// ============================================================
// 4. EXPORTACIÓN DEL MÓDULO
// ============================================================
module.exports = { AppError, errorHandler };