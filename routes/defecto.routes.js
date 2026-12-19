// ============================================================
// ARCHIVO: routes/defecto.routes.js
// FUNCIONALIDAD: Define los endpoints CRUD del catálogo maestro
//   de defectos (/api/defectos). Permite lectura a usuarios
//   autenticados y restringe la gestión (POST/PUT/DELETE) a "admin".
//
// ÍNDICE:
//   1. Importaciones y configuración del enrutador
//   2. Seguridad global del recurso (/api/defectos)
//   3. Endpoints CRUD de defectos
//      3.1. Lectura abierta a usuarios autenticados (user y admin)
//      3.2. Escritura restringida a administradores (403 si es user)
//   4. Exportación del enrutador
// ============================================================

// --- 1. Importaciones y configuración del enrutador ---
const express = require('express');
const router = express.Router();
const defectoController = require('../controllers/defecto.controller');
const authGuard = require('../middlewares/authGuard');
const roleGuard = require('../middlewares/roleGuard');

// --- 2. Seguridad global del recurso (/api/defectos) ---
router.use(authGuard);

// --- 3. Endpoints CRUD de defectos ---

// 3.1. Lectura abierta a usuarios autenticados (user y admin)
router.get('/', defectoController.listarDefectos);
router.get('/:id', defectoController.obtenerDefecto);

// 3.2. Escritura restringida a administradores (403 si es user)
router.post('/', roleGuard(['admin']), defectoController.crearDefecto);
router.put('/:id', roleGuard(['admin']), defectoController.actualizarDefecto);
router.delete('/:id', roleGuard(['admin']), defectoController.eliminarDefecto);

// --- 4. Exportación del enrutador ---
module.exports = router;