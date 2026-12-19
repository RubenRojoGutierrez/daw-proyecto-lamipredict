// ============================================================
// 1. IMPORTACIONES
// ============================================================
const jwt = require('jsonwebtoken');
const { AppError } = require('./errorHandler');

// ============================================================
// 2. MIDDLEWARE DE AUTENTICACIÓN JWT (BEARER)
// ============================================================

// 2.1. Extrae, valida la cabecera Authorization e inyecta req.user
function authGuard(req, res, next) {
  // 2.1.1. Verifica configuración obligatoria del secreto JWT en servidor
  if (!process.env.JWT_SECRET) {
    return next(
      new AppError(
        500,
        'Error de Configuración de Seguridad',
        'La clave JWT_SECRET no está configurada en el servidor.',
        'https://api.lamipredict.es/errors/server-misconfiguration'
      )
    );
  }

  // 2.1.2. Comprueba presencia y formato estricto: "Bearer <token>"
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return next(
      new AppError(
        401,
        'No Autenticado',
        'Falta el token de autenticación en la cabecera Authorization.',
        'https://api.lamipredict.es/errors/unauthorized'
      )
    );
  }

  const partes = authHeader.trim().split(/\s+/);
  if (partes.length !== 2 || partes[0].toLowerCase() !== 'bearer' || !partes[1]) {
    return next(
      new AppError(
        401,
        'Formato de Autorización Inválido',
        'La cabecera Authorization debe usar el formato: Bearer <token>.',
        'https://api.lamipredict.es/errors/unauthorized'
      )
    );
  }

  const token = partes[1];

  // 2.2. Verificación criptográfica y vigencia del token JWT
  try {
    // Nota: fijaremos { algorithms: ['HS256'] } al auditar routes/auth.routes.js en Lote 2B
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = payload; // Estructura esperada: { id_usuario, email, rol }
    return next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return next(
        new AppError(
          401,
          'Sesión Expirada',
          'El token JWT ha caducado. Inicia sesión de nuevo.',
          'https://api.lamipredict.es/errors/token-expired'
        )
      );
    }

    return next(
      new AppError(
        401,
        'Token Inválido',
        'El token JWT proporcionado no es válido.',
        'https://api.lamipredict.es/errors/invalid-token'
      )
    );
  }
}

// ============================================================
// 3. EXPORTACIÓN DEL MÓDULO
// ============================================================
module.exports = authGuard;