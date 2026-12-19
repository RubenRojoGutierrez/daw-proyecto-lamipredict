// ============================================================
// 1. IMPORTACIONES Y CONFIGURACIÓN DEL ENRUTADOR
// ============================================================
const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');

// ============================================================
// 2. ENDPOINTS PÚBLICOS DE AUTENTICACIÓN (/api/auth)
// ============================================================

// 2.1. Registro público de cuenta (validar en controlador que fuerza rol "user")
router.post('/register', authController.register);

// 2.2. Inicio de sesión y emisión de token JWT
router.post('/login', authController.login);

// ============================================================
// 3. EXPORTACIÓN DEL ENRUTADOR
// ============================================================
module.exports = router;