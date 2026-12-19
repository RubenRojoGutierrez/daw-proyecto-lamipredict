// ============================================================
// 1. IMPORTACIONES Y CONFIGURACIÓN DEL ENRUTADOR
// ============================================================
const express = require('express');
const router = express.Router();
const registroCalidadController = require('../controllers/registroCalidad.controller');
const authGuard = require('../middlewares/authGuard');
const roleGuard = require('../middlewares/roleGuard');

// ============================================================
// 2. SEGURIDAD GLOBAL DEL RECURSO M:N (/api/calidad)
// ============================================================

// 2.1. Todas las operaciones sobre registros de calidad requieren JWT válido (401)
router.use(authGuard);

// ============================================================
// 3. ENDPOINTS DE LA ENTIDAD INTERMEDIA M:N (PIEZA <-> DEFECTO)
// ============================================================

// 3.1. Consulta y registro operativo de inspecciones (roles: user y admin)
router.get('/', registroCalidadController.listarRegistrosCalidad);
router.get('/:id', registroCalidadController.obtenerRegistroCalidad);
router.post('/', registroCalidadController.crearRegistroCalidad);

// 3.2. Edición y borrado de histórico de calidad (solo rol admin -> 403 si es user)
router.put('/:id', roleGuard(['admin']), registroCalidadController.actualizarRegistroCalidad);
router.delete('/:id', roleGuard(['admin']), registroCalidadController.eliminarRegistroCalidad);

// ============================================================
// 4. EXPORTACIÓN DEL ENRUTADOR
// ============================================================
module.exports = router;