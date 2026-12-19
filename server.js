// ============================================================
// 1. CARGA DE ENTORNO E IMPORTACIÓN DE MÓDULOS
// ============================================================

// 1.1. Carga temprana de variables de entorno (.env)
require('dotenv').config();

// 1.2. Dependencias externas y nativas de Node.js
const express = require('express');
const cors = require('cors');
const path = require('path');
const { PrismaClient } = require('@prisma/client');

// 1.3. Módulos internos (gemelo digital y middleware de errores RFC 9457)
const { iniciarSimuladorInterno } = require('./plcSimulator');
const { AppError, errorHandler } = require('./middlewares/errorHandler');

// 1.4. Importación de enrutadores de la API REST
const authRoutes = require('./routes/auth.routes');
const usuarioRoutes = require('./routes/usuario.routes');
const maquinaRoutes = require('./routes/maquina.routes');
const piezaRoutes = require('./routes/pieza.routes');
const defectoRoutes = require('./routes/defecto.routes');
const registroCalidadRoutes = require('./routes/registroCalidad.routes');
const telemetriaRoutes = require('./routes/telemetria.routes');

// ============================================================
// 2. INICIALIZACIÓN DE LA APLICACIÓN Y BASE DE DATOS
// ============================================================

// 2.1. Instancia de Express y puerto configurable por entorno
const app = express();
const PORT = process.env.PORT || 3000;

// 2.2. Instancia de Prisma empleada en el chequeo real de /health
const prisma = new PrismaClient();

// 2.3. Confianza en el proxy inverso de Render (HTTPS / IP real)
app.set('trust proxy', 1);

// ============================================================
// 3. MIDDLEWARES GLOBALES DE SEGURIDAD Y PARSEO
// ============================================================

// 3.1. Lista blanca CORS construida desde CORS_ORIGIN (sin comodín '*')
const origenesPermitidos = (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((origen) => origen.trim().replace(/\/$/, ''))
    .filter(Boolean);

// 3.2. Política CORS restrictiva (permite clientes sin cabecera Origin: curl, healthcheck, PLC externo)
const corsOptions = {
    origin: (origin, callback) => {
        if (!origin) {
            return callback(null, true);
        }

        const origenNormalizado = origin.replace(/\/$/, '');
        if (origenesPermitidos.includes(origenNormalizado)) {
            return callback(null, true);
        }

        return callback(
            new AppError(
                403,
                'Origen No Permitido',
                `El origen ${origin} no está autorizado por la política CORS.`,
                'https://api.lamipredict.es/errors/cors-forbidden'
            )
        );
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
    optionsSuccessStatus: 204,
};

app.use(cors(corsOptions));

// 3.3. Parseo del cuerpo JSON con límite de tamaño de seguridad
app.use(express.json({ limit: '1mb' }));

// ============================================================
// 4. RUTAS DE MONITORIZACIÓN Y SERVICIO BASE
// ============================================================

// 4.1. Ruta raíz de verificación básica
app.get('/', (req, res) => {
    res.status(200).json({
        estado: 'OK',
        servicio: 'LamiPredict API REST',
        version: '0.3.0-mvp',
        timestamp: new Date().toISOString(),
    });
});

// 4.2. Endpoint público de salud (/health y /api/health) con prueba real a PostgreSQL
const responderHealth = async (req, res) => {
    try {
        await prisma.$queryRaw`SELECT 1`;
        return res.status(200).json({
            status: 'ok',
            service: 'lamipredict-api',
            database: 'connected',
            environment: process.env.NODE_ENV || 'development',
            uptimeSeconds: Math.floor(process.uptime()),
            timestamp: new Date().toISOString(),
        });
    } catch (error) {
        console.error('[HEALTH] Error conectando con la base de datos:', error.message);
        return res.status(503).json({
            status: 'error',
            service: 'lamipredict-api',
            database: 'disconnected',
            timestamp: new Date().toISOString(),
        });
    }
};

app.get('/health', responderHealth);
app.get('/api/health', responderHealth);

// 4.3. Vista HTML heredada (dashboard estático de iteraciones previas)
app.get('/dashboard', (req, res) => {
    res.sendFile(path.join(__dirname, 'dashboard.html'));
});

// ============================================================
// 5. CONEXIÓN DE ENDPOINTS DE LA API REST (/api/*)
// ============================================================

// 5.1. Autenticación y gestión de usuarios (RBAC)
app.use('/api/auth', authRoutes);
app.use('/api/usuarios', usuarioRoutes);

// 5.2. Entidades maestras de planta y trazabilidad de piezas
app.use('/api/maquinas', maquinaRoutes);
app.use('/api/piezas', piezaRoutes);
app.use('/api/defectos', defectoRoutes);

// 5.3. Entidad intermedia M:N de calidad y series temporales de telemetría
app.use('/api/calidad', registroCalidadRoutes);
app.use('/api/telemetria', telemetriaRoutes);

// ============================================================
// 6. MANEJO CENTRALIZADO DE ERRORES (RFC 9457)
// ============================================================

// 6.1. Captura de rutas inexistentes (404 Not Found)
app.use((req, res, next) => {
    next(
        new AppError(
            404,
            'Ruta No Encontrada',
            `No existe el endpoint ${req.originalUrl}`,
            'https://api.lamipredict.es/errors/not-found'
        )
    );
});

// 6.2. Middleware global de errores (registrado en última posición)
app.use(errorHandler);

// ============================================================
// 7. ARRANQUE DEL SERVIDOR Y CIERRE CONTROLADO
// ============================================================

// 7.1. Arranque en puerto HTTP y puesta en marcha del gemelo digital integrado
const server = app.listen(PORT, () => {
    console.log(`[SERVER] LamiPredict API activa en puerto ${PORT}`);
    if (origenesPermitidos.length === 0) {
        console.warn('[CORS] Advertencia: CORS_ORIGIN no está definido; las peticiones de navegador con Origin serán rechazadas.');
    } else {
        console.log(`[CORS] Orígenes permitidos: ${origenesPermitidos.join(', ')}`);
    }
    iniciarSimuladorInterno();
});

// 7.2. Cierre ordenado de conexiones HTTP y Prisma ante señales de Render
const cerrarServidor = async (senal) => {
    console.log(`[SERVER] Señal ${senal} recibida. Cerrando conexiones...`);
    server.close(async () => {
        await prisma.$disconnect();
        process.exit(0);
    });
};

process.on('SIGTERM', () => cerrarServidor('SIGTERM'));
process.on('SIGINT', () => cerrarServidor('SIGINT'));