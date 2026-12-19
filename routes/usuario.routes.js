// ============================================================
// ARCHIVO: routes/usuario.routes.js
// FUNCIONALIDAD: Define los endpoints CRUD para la gestión de
//   usuarios (/api/usuarios). Todo el recurso queda protegido
//   por autenticación JWT (401) y rol exclusivo "admin" (403).
//
// ÍNDICE:
//   1. Importaciones y configuración del enrutador
//   2. Seguridad global del recurso (/api/usuarios)
//      2.1. Autenticación JWT obligatoria (authGuard -> 401)
//      2.2. Restricción exclusiva a administradores (roleGuard -> 403)
//   3. Endpoints CRUD de usuarios
//      3.1. Consultas (GET listado y detalle)
//      3.2. Operaciones de escritura (POST, PUT y DELETE)
//   4. Exportación del enrutador
// ============================================================

// --- 1. Importaciones y configuración del enrutador ---
const express = require('express');
const router = express.Router();
const usuarioController = require('../controllers/usuario.controller');
const authGuard = require('../middlewares/authGuard');
const roleGuard = require('../middlewares/roleGuard');

// --- 2. Seguridad global del recurso (/api/usuarios) ---

// 2.1. Autenticación JWT obligatoria (authGuard -> 401)
router.use(authGuard);

// 2.2. Restricción exclusiva a administradores (roleGuard -> 403)
router.use(roleGuard(['admin']));

// --- 3. Endpoints CRUD de usuarios ---

// 3.1. Consultas (GET listado y detalle)
router.get('/', usuarioController.listarUsuarios);
router.get('/:id', usuarioController.obtenerUsuario);

// 3.2. Operaciones de escritura (POST, PUT y DELETE)
router.post('/', usuarioController.crearUsuario);
router.put('/:id', usuarioController.actualizarUsuario);
router.delete('/:id', usuarioController.eliminarUsuario);

// --- 4. Exportación del enrutador ---
module.exports = router;