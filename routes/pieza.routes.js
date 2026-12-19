// ============================================================
// 1. IMPORTACIONES Y CONFIGURACIÓN DEL ENRUTADOR
// ============================================================
const express = require('express');
const router = express.Router();
const piezaController = require('../controllers/pieza.controller');
const authGuard = require('../middlewares/authGuard');

// ============================================================
// 2. SEGURIDAD GLOBAL DEL RECURSO (/api/piezas)
// ============================================================

// 2.1. Todas las operaciones sobre piezas requieren JWT válido (401 si falta o caduca)
router.use(authGuard);

// ============================================================
// 3. ENDPOINTS CRUD DE TRAZABILIDAD DE PIEZAS
// ============================================================

// 3.1. Consulta de listado e inspección individual (user y admin)
router.get('/', piezaController.listarPiezas);
router.get('/:id', piezaController.obtenerPieza);

// 3.2. Alta, modificación y borrado (validar en controlador propiedad/rol si procede)
router.post('/', piezaController.crearPieza);
router.put('/:id', piezaController.actualizarPieza);
router.delete('/:id', piezaController.eliminarPieza);

// ============================================================
// 4. EXPORTACIÓN DEL ENRUTADOR
// ============================================================
module.exports = router;