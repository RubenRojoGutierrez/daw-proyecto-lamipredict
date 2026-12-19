// ============================================================
// 1. IMPORTACIONES
// ============================================================
const { AppError } = require('./errorHandler');

// ============================================================
// 2. FÁBRICA DE MIDDLEWARE RBAC (CONTROL POR ROLES)
// ============================================================

// 2.1. Permite el paso solo si el usuario autenticado posee alguno de los roles indicados
function roleGuard(rolesPermitidos = []) {
  const listaRoles = (Array.isArray(rolesPermitidos) ? rolesPermitidos : [rolesPermitidos])
    .map((rol) => String(rol).trim().toLowerCase())
    .filter(Boolean);

  return (req, res, next) => {
    // 2.1.1. Red de seguridad: si falta req.user, responde 401 (no autenticado)
    if (!req.user) {
      return next(
        new AppError(
          401,
          'No Autenticado',
          'Debes iniciar sesión para acceder a este recurso.',
          'https://api.lamipredict.es/errors/unauthorized'
        )
      );
    }

    // 2.1.2. Comprobación del rol (fallo cerrado si la lista estuviese vacía)
    const rolUsuario = String(req.user.rol || '').trim().toLowerCase();
    if (listaRoles.length === 0 || !listaRoles.includes(rolUsuario)) {
      return next(
        new AppError(
          403,
          'Acceso Denegado',
          'No tienes permisos suficientes para realizar esta acción.',
          'https://api.lamipredict.es/errors/forbidden'
        )
      );
    }

    return next();
  };
}

// ============================================================
// 3. EXPORTACIÓN DEL MÓDULO
// ============================================================
module.exports = roleGuard;