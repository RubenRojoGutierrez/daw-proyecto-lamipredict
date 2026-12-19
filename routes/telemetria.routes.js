// ============================================================
// ARCHIVO: routes/telemetria.routes.js
// FUNCIONALIDAD: Define los endpoints de consulta e ingesta de
//   telemetría industrial (/api/telemetria), protegidos con JWT.
//
// ÍNDICE:
//   1. Importaciones y configuración del enrutador
//   2. Seguridad global del recurso (/api/telemetria)
//   3. Endpoints de series temporales de sensores
//      3.1. Consultas de histórico y últimas lecturas (GET)
//      3.2. Ingesta de nuevas muestras de sensores (POST)
//   4. Exportación del enrutador
// ============================================================

// --- 1. Importaciones y configuración del enrutador ---
const express = require('express');
const router = express.Router();
const telemetriaController = require('../controllers/telemetria.controller');
const authGuard = require('../middlewares/authGuard');

// --- 2. Seguridad global del recurso (/api/telemetria) ---
router.use(authGuard);

// --- 3. Endpoints de series temporales de sensores ---

// 3.1. Consultas de histórico y últimas lecturas (GET)
router.get('/', telemetriaController.listarTelemetrias);
router.get('/ultimas', telemetriaController.obtenerUltimasLecturas);

// 3.2. Ingesta de nuevas muestras de sensores (POST)
// Nota: actualmente admite cualquier usuario autenticado (user y admin)
router.post('/', telemetriaController.guardarTelemetria);

// --- 4. Exportación del enrutador ---
module.exports = router;