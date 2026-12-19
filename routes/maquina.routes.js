// ============================================================
// ARCHIVO: routes/maquina.routes.js
// FUNCIONALIDAD: Define los endpoints CRUD del catálogo de
//   máquinas (/api/maquinas). Permite lectura a cualquier usuario
//   autenticado y restringe altas, cambios y bajas a rol "admin".
//
// ÍNDICE:
//   1. Importaciones y configuración del enrutador
//   2. Seguridad global del recurso (/api/maquinas)
//   3. Endpoints CRUD de máquinas
//      3.1. Lectura abierta a usuarios autenticados (user y admin)
//      3.2. Escritura restringida a administradores (403 si es user)
//   4. Exportación del enrutador
// ============================================================

// --- 1. Importaciones y configuración del enrutador ---
const express = require('express');
const router = express.Router();
const maquinaController = require('../controllers/maquina.controller');
const authGuard = require('../middlewares/authGuard');
const roleGuard = require('../middlewares/roleGuard');

// --- 2. Seguridad global del recurso (/api/maquinas) ---
router.use(authGuard);

// --- 3. Endpoints CRUD de máquinas ---

// 3.1. Lectura abierta a usuarios autenticados (user y admin)
router.get('/', maquinaController.listarMaquinas);
router.get('/:id', maquinaController.obtenerMaquina);

// 3.2. Escritura restringida a administradores (403 si es user)
router.post('/', roleGuard(['admin']), maquinaController.crearMaquina);
router.put('/:id', roleGuard(['admin']), maquinaController.actualizarMaquina);
router.delete('/:id', roleGuard(['admin']), maquinaController.eliminarMaquina);

// --- 4. Exportación del enrutador ---
module.exports = router;