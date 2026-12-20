# LamiPredict — Sistema MES/SCADA de Trazabilidad y Telemetría Industrial

Plataforma web full-stack para la monitorización en tiempo real, trazabilidad de lotes y control de calidad de una **línea de fabricación de vidrio laminado**, desarrollada como Proyecto de Fin de Ciclo del **CFGS en Desarrollo de Aplicaciones Web (DAW)** (CIFP Avilés, Asturias).

---

## Despliegue en Producción (HTTPS)

| Servicio | Plataforma | URL Pública |
| :--- | :--- | :--- |
| **Frontend SPA (Vue 3)** | Render Static Site | [https://daw-proyecto-lamipredict-1.onrender.com](https://daw-proyecto-lamipredict-1.onrender.com) |
| **Backend API REST (Express)** | Render Web Service | `https://daw-proyecto-lamipredict.onrender.com/api` |
| **Base de Datos (PostgreSQL)** | Neon Serverless (`eu-central-1`) | Conexión TLS (`sslmode=require&connect_timeout=30`) gestionada con Prisma ORM |

> **Nota sobre instancias gratuitas:** Si los servicios de Render llevan más de 15 minutos sin tráfico, la primera petición puede tardar ~30–40 segundos en reactivar el contenedor. Para absorber ese arranque en frío, el cliente Axios aplica un *timeout* de **45 s** y la pantalla de login avisa si la respuesta tarda más de 3,5 s. Al despertar, el gemelo digital integrado comienza a generar telemetría automáticamente.

### Credenciales de Acceso Demo (`prisma/seed.js`)

| Rol | Correo electrónico | Contraseña | Permisos principales |
| :--- | :--- | :--- | :--- |
| **Administrador (`admin`)** | `admin@cifpaviles.es` | `Admin1234!` | Acceso total: usuarios, máquinas, catálogo de defectos, todas las piezas, calidad y telemetría |
| **Operario 1 (`user`)** | `user1@cifpaviles.es` | `User1234!` | Dashboard en vivo, trazabilidad propia (Anti-BOLA), registro de calidad y lectura de equipos/catálogo |
| **Operario 2 (`user`)** | `user2@cifpaviles.es` | `User1234!` | Cuenta operaria independiente para validar aislamiento de piezas entre usuarios (`403`) |

---

## Arquitectura del Sistema

El sistema reproduce una arquitectura industrial dividida en cuatro capas desacopladas:

```text
[ Gemelo Digital PLC ] ──(Prisma / REST HTTPS)──> [ API REST Node.js + Express ] ──> [ PostgreSQL (Neon) ]
   (plcSimulator.js /                                 (JWT + RBAC + Zod + RFC 9457)
    simulador_plc.js)                                               ▲
                                                                    │ HTTPS / JSON
                                                      [ SPA Vue 3 + Pinia + Chart.js ]
```

1. **Capa de Planta / Gemelo Digital (OT):**
   - **Modo integrado (`plcSimulator.js`):** se inicia junto con `server.js` en producción y arranca por defecto salvo que `AUTO_SIMULATOR` valga exactamente `'false'`. Simula el paso de láminas por lavadora, sala blanca, calandras y horno para alimentar el Dashboard sin hardware físico ni scripts locales.
   - **Modo cliente Edge externo (`simulador_plc.js`):** script independiente en Node.js pensado para pruebas locales o demostraciones controladas que se autentica mediante `POST /api/auth/login` e inyecta lecturas por HTTP/HTTPS contra `/api/telemetria`.
2. **Capa Backend (`server.js`, `routes/`, `controllers/`, `services/`, `middlewares/`):** API REST en Node.js y Express estructurada en capas con validación mediante **Zod**, autenticación *stateless* con **JWT**, hash de contraseñas (`bcryptjs`), control de acceso por roles (**RBAC**) y propiedad (**Anti-BOLA**), política **CORS** por lista blanca (`CORS_ORIGIN`, sin comodín `*`), límite de payload JSON de `1 mb` y errores estandarizados según **RFC 9457** (`application/problem+json`). Incluye además la vista HTML auxiliar `dashboard.html` servida por `res.sendFile`.
3. **Capa de Persistencia (`prisma/`):** modelo relacional en PostgreSQL gestionado con **Prisma ORM** (`Usuario`, `Maquina`, `Pieza`, `Defecto`, `RegistroCalidad` y `Telemetria`).
4. **Capa de Presentación (`frontend/`):** SPA en **Vue 3** (Composition API) con **Pinia** (estado de sesión JWT y cola de notificaciones toast), **Vue Router** con guardas de autenticación/rol y purga de tokens expirados, **Axios** con interceptores RFC 9457 y **Chart.js / vue-chartjs** con polling seguro cada ~2 s para telemetría (pausable y detenido en pestañas ocultas).

---

## Stack Tecnológico

- **Frontend:** Vue 3, Vite, Pinia, Vue Router, Axios, Chart.js, `vue-chartjs`, `lucide-vue-next`, CSS3 (tema oscuro y diseño responsive).
- **Backend:** Node.js, Express, Zod, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `cors`, `dotenv`.
- **ORM y Base de Datos:** Prisma ORM y PostgreSQL (Neon Cloud en producción / PostgreSQL en desarrollo).
- **Control de Versiones y CI/CD:** Git, GitHub Flow con Pull Requests protegidas en `main`, Conventional Commits y despliegue continuo en Render.

---

## Modelo de Datos y Control de Acceso (RBAC)

### Entidades principales
- **`Usuario`:** nombre, correo único, contraseña cifrada y rol (`admin` | `user`).
- **`Maquina`:** estaciones de la línea de laminado (lavadora, sala blanca, calandras, horno de pre-laminado, autoclave).
- **`Pieza`:** unidad trazada identificada por código único (`id_pieza`), programa de fabricación, carro, lote de vidrio base, lote de lámina PVB y operario propietario (`id_usuario`).
- **`Defecto`:** catálogo tipificado de anomalías (`nombre` y `descripcion` técnica obligatoria de 3 a 500 caracteres).
- **`RegistroCalidad` (relación N:M):** parte de inspección que vincula `Pieza` y `Defecto` con severidad (`BAJA` | `MEDIA` | `CRITICA`) y observaciones opcionales.
- **`Telemetria`:** series temporales de proceso (temperaturas de sala blanca/ensamblado/horno, humedad y variables de línea) vinculadas a máquina y pieza con validación de claves foráneas.

### Matriz de permisos (RBAC)

| Recurso | Método y ruta | `user` (Operario) | `admin` (Administrador) | Notas |
| :--- | :--- | :---: | :---: | :--- |
| **Auth** | `POST /api/auth/register` | Público | Público | Sin JWT; asigna siempre rol `user` |
| **Auth** | `POST /api/auth/login` | Público | Público | Devuelve token JWT |
| **Usuarios** | `GET / PUT / DELETE` en `/api/usuarios` y `/api/usuarios/:id` | Denegado (`403`) | Permitido | `authGuard` + `roleGuard(['admin'])` |
| **Usuarios** | `POST /api/usuarios` | Denegado (`403`) | Permitido | Respeta el rol seleccionado (`user` o `admin`) |
| **Máquinas** | `GET /api/maquinas`, `GET /api/maquinas/:id` | Permitido | Permitido | Requiere JWT |
| **Máquinas** | `POST / PUT / DELETE` en `/api/maquinas` | Denegado (`403`) | Permitido | `roleGuard(['admin'])` |
| **Piezas** | `GET / PUT / DELETE` en `/api/piezas` y `/api/piezas/:id` | Solo propias | Todas | Control Anti-BOLA en servicio (`403` si es ajena) |
| **Piezas** | `POST /api/piezas` | Permitido | Permitido | Queda asociada al `id_usuario` del JWT |
| **Defectos** | `GET /api/defectos`, `GET /api/defectos/:id` | Permitido | Permitido | Consulta del catálogo tipificado |
| **Defectos** | `POST / PUT / DELETE` en `/api/defectos` | Denegado (`403`) | Permitido | `roleGuard(['admin'])`; exige `descripcion` |
| **Calidad (N:M)** | `GET /api/calidad`, `GET /api/calidad/:id`, `POST /api/calidad` | Permitido | Permitido | `gravedad`: `BAJA`, `MEDIA` o `CRITICA` |
| **Calidad (N:M)** | `PUT / DELETE` en `/api/calidad/:id` | Denegado (`403`) | Permitido | `roleGuard(['admin'])` |
| **Telemetría** | `GET /api/telemetria`, `GET /api/telemetria/ultimas` | Permitido | Permitido | Lecturas históricas y recientes para Dashboard |
| **Telemetría** | `POST /api/telemetria` | Permitido | Permitido | Requiere JWT (`authGuard`); valida FK en transacción |

---

## Estructura del Repositorio

```text
daw-proyecto-lamipredict/
├── controllers/               # Validación Zod, control HTTP y formato RFC 9457
├── frontend/                  # Aplicación SPA Vue 3 + Vite
│   ├── src/
│   │   ├── api/               # Cliente Axios, interceptores JWT y RFC 9457
│   │   ├── components/        # AppLayout (sidebar/topbar RBAC) y ToastContainer
│   │   ├── router/            # Rutas history y guardas de autenticación/rol
│   │   ├── stores/            # Stores Pinia (auth.store.js, ui.store.js)
│   │   ├── views/             # Login, Dashboard, Trazabilidad, Calidad, Máquinas y Usuarios
│   │   ├── App.vue
│   │   ├── main.js
│   │   └── style.css          # Sistema de diseño oscuro y utilidades globales
│   ├── vite.config.js
│   └── package.json
├── middlewares/               # authGuard (401), roleGuard (403) y errorHandler (RFC 9457)
├── prisma/
│   ├── schema.prisma          # Definición del modelo de datos PostgreSQL
│   └── seed.js                # Carga inicial de usuarios demo, máquinas y defectos
├── routes/                    # Definición de enrutadores Express (/api/*)
├── services/                  # Lógica de negocio, Anti-BOLA y consultas Prisma
├── dashboard.html             # Vista HTML auxiliar servida por Express
├── plcSimulator.js            # Gemelo digital integrado en el servidor
├── simulador_plc.js           # Cliente PLC externo (modo Edge)
├── server.js                  # Punto de entrada de la API Express
└── package.json
```

---

## Instalación y Ejecución en Local

### 1. Requisitos previos
- Node.js 18 o superior.
- Una instancia de PostgreSQL (local o en Neon).

### 2. Variables de entorno

Crea un archivo `.env` en la raíz del proyecto para el backend:

```env
PORT=3000
NODE_ENV=development
DATABASE_URL="postgresql://USUARIO:PASSWORD@HOST:5432/lamipredict?sslmode=require&connect_timeout=30"
JWT_SECRET="clave_secreta_desarrollo_lamipredict"
CORS_ORIGIN="http://localhost:5173"
AUTO_SIMULATOR="true"
```

> **Nota:** En `DATABASE_URL` para Neon se recomienda usar `?sslmode=require&connect_timeout=30` y omitir `channel_binding`. En `CORS_ORIGIN` indica el origen del frontend **sin barra final** (varios orígenes separados por comas).

Crea un archivo `frontend/.env` para el cliente Vue:

```env
VITE_API_URL="http://localhost:3000/api"
```

### 3. Arranque del Backend y Base de Datos

```bash
npm install
npx prisma generate
npx prisma migrate deploy
npx prisma db seed
node server.js
```

### 4. Arranque del Frontend

```bash
cd frontend
npm install
npm run dev
```

### 5. Ejecución opcional del Simulador PLC Externo (`simulador_plc.js`)

Si desactivas el simulador integrado (`AUTO_SIMULATOR=false`), puedes lanzar el cliente Edge desde la raíz del proyecto:

**Bash (Linux / macOS):**
```bash
# Contra entorno local (por defecto http://localhost:3000/api)
node simulador_plc.js

# Contra la API en producción
API_URL="[https://daw-proyecto-lamipredict.onrender.com/api](https://daw-proyecto-lamipredict.onrender.com/api)" node simulador_plc.js
```

**PowerShell (Windows):**
```powershell
# Contra entorno local
node simulador_plc.js

# Contra la API en producción
$env:API_URL="[https://daw-proyecto-lamipredict.onrender.com/api](https://daw-proyecto-lamipredict.onrender.com/api)"
node simulador_plc.js
```

---

## Autor

**Rubén Rojo Gutiérrez** — CFGS Desarrollo de Aplicaciones Web (DAW), CIFP Avilés.