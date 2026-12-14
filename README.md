# LamiPredict — Sistema MES/SCADA de Trazabilidad y Telemetría Industrial

Plataforma web full-stack para la monitorización en tiempo real, trazabilidad de lotes y control de calidad de una **línea de fabricación de vidrio laminado**, desarrollada como Proyecto de Fin de Ciclo del **CFGS en Desarrollo de Aplicaciones Web (DAW)** (CIFP Avilés, Asturias).

---

## Despliegue en Producción (HTTPS)

| Servicio | Plataforma | URL Pública |
| :--- | :--- | :--- |
| **Frontend SPA (Vue 3)** | Render Static Site | [https://daw-proyecto-lamipredict-1.onrender.com](https://daw-proyecto-lamipredict-1.onrender.com) |
| **Backend API REST (Express)** | Render Web Service | `https://daw-proyecto-lamipredict.onrender.com/api` |
| **Base de Datos (PostgreSQL)** | Neon Serverless (`eu-central-1`) | Conexión TLS (`sslmode=require`) gestionada con Prisma ORM |

> **Nota sobre instancias gratuitas:** Si los servicios de Render llevan más de 15 minutos sin tráfico, la primera petición puede tardar ~30–40 segundos en reactivar el contenedor. Al despertar, el gemelo digital integrado comienza a generar órdenes de fabricación y telemetría automáticamente.

### Credenciales de Acceso Demo

| Rol | Correo electrónico | Contraseña | Permisos principales |
| :--- | :--- | :--- | :--- |
| **Administrador** | `admin@cifpaviles.es` | `Admin1234!` | Acceso total, gestión de usuarios, máquinas, piezas, defectos y telemetría |
| **Operario (`user`)** | `user@cifpaviles.es` | `User1234!` | Consulta de dashboard en vivo, trazabilidad de piezas y registro operativo |

---

## Arquitectura del Sistema

El sistema reproduce una arquitectura industrial dividida en cuatro capas desacopladas:

```text
[ Gemelo Digital PLC ] ──(Prisma / REST HTTPS)──> [ API REST Node.js + Express ] ──> [ PostgreSQL (Neon) ]
   (plcSimulator.js /                                  (JWT + RBAC + RFC 9457)
    simulador_plc.js)                                            ▲
                                                                 │ HTTPS / JSON
                                                    [ SPA Vue 3 + Vite + Chart.js ]
```

1. **Capa de Planta / Gemelo Digital (OT):**
   * **Modo integrado (`plcSimulator.js`):** se inicia junto con `server.js` en producción (`AUTO_SIMULATOR=true` por defecto), simulando el paso de láminas de vidrio por lavadora, sala blanca, calandras y horno, y rotando el histórico para mantener ligera la base de datos.
   * **Modo cliente Edge externo (`simulador_plc.js`):** script independiente en Node.js que se autentica mediante `POST /api/auth/login` e inyecta lecturas por HTTP/HTTPS contra `/api/piezas` y `/api/telemetria`.
2. **Capa Backend (`server.js`, `routes/`, `middlewares/`):** API RESTful desarrollada en Node.js y Express con validación de entrada, autenticación stateless mediante **JWT**, cifrado de contraseñas con **bcryptjs**, control de acceso basado en roles (**RBAC**) y respuestas de error estandarizadas según **RFC 9457** (*Problem Details for HTTP APIs*).
3. **Capa de Persistencia (`prisma/`):** Modelado relacional en PostgreSQL gestionado con **Prisma ORM** (`Usuario`, `Maquina`, `Pieza`, `Defecto`, `Telemetria`).
4. **Capa de Presentación (`frontend/`):** Single Page Application (SPA) construida con **Vue 3** (Composition API), **Vue Router** con guardas de navegación por rol, **Axios** con interceptores JWT y gráficas dinámicas en tiempo real.

---

## Stack Tecnológico

* **Frontend:** Vue 3, Vite, Vue Router, Axios, Chart.js, CSS3 / Diseño Responsive.
* **Backend:** Node.js, Express, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `cors`, `dotenv`.
* **ORM y Base de Datos:** Prisma ORM 5, PostgreSQL (Neon Cloud en producción / MySQL o PostgreSQL en desarrollo).
* **Control de Versiones y CI/CD:** Git, GitHub Flow (`main` / `develop` / `feature/*`), Conventional Commits y despliegue continuo en Render.

---

## Modelo de Datos y Control de Acceso (RBAC)

### Entidades principales
* **`Usuario`:** credenciales, nombre, rol (`admin` | `user`) y estado de cuenta.
* **`Maquina`:** estaciones de la línea de laminado (lavadora, sala blanca, calandras, horno de pre-laminado, autoclave).
* **`Pieza`:** unidad fabricada identificada por código único (`PROD-XXXX-NNN`), programa de fabricación, carro, lote de vidrio base y lote de intercalario PVB.
* **`Telemetria`:** series temporales de 11 variables de proceso (temperaturas, velocidades de cinta, presiones de calandra, humedad y resistencias activas) vinculadas a máquina y pieza.
* **`Defecto`:** incidencias de calidad detectadas por pieza (burbujas, delaminación, rotura térmica, impurezas) con severidad y observaciones.

### Matriz de permisos (RBAC)

| Recurso / Endpoint | `user` (Operario) | `admin` (Administrador) |
| :--- | :---: | :---: |
| `POST /api/auth/login` | Público | Público |
| `GET /api/telemetria`, `/api/piezas`, `/api/maquinas`, `/api/defectos` | Permitido | Permitido |
| `POST / PUT / DELETE` en `/api/piezas` y `/api/defectos` | Permitido | Permitido |
| `POST / PUT / DELETE` en `/api/maquinas` | Denegado (`403`) | Permitido |
| `GET / POST / PUT / DELETE` en `/api/usuarios` | Denegado (`403`) | Permitido |

---

## Estructura del Repositorio

```text
daw-proyecto-lamipredict/
├── frontend/                  # Aplicación SPA Vue 3 + Vite
│   ├── src/
│   │   ├── api/               # Cliente Axios e interceptores JWT
│   │   ├── components/        # Componentes reutilizables y gráficas SCADA
│   │   ├── router/            # Rutas y guardas de autenticación/rol
│   │   └── views/             # Dashboard, Trazabilidad, Calidad, Máquinas, Usuarios
│   └── package.json
├── middlewares/               # Autenticación JWT, autorización RBAC y errores RFC 9457
├── prisma/
│   ├── schema.prisma          # Definición del modelo de datos PostgreSQL
│   └── seed.js                # Carga inicial de usuarios demo y máquinas
├── routes/                    # Controladores y rutas REST (/api/*)
├── plcSimulator.js            # Gemelo digital integrado en el servidor
├── simulador_plc.js           # Cliente PLC externo (capa Edge)
├── server.js                  # Punto de entrada de la API Express
└── package.json
```

---

## Instalación y Ejecución en Local

### 1. Requisitos previos
* Node.js 18 o superior.
* Una instancia de PostgreSQL (local o en Neon).

### 2. Variables de entorno

Crea un archivo `.env` en la raíz del proyecto para el backend:

```env
PORT=3000
NODE_ENV=development
DATABASE_URL="postgresql://USUARIO:PASSWORD@HOST:5432/lamipredict?sslmode=require"
JWT_SECRET="clave_secreta_desarrollo_lamipredict"
CORS_ORIGIN="http://localhost:5173"
AUTO_SIMULATOR="true"
```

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

Si se desactiva el simulador integrado (`AUTO_SIMULATOR=false`), puede lanzarse el cliente externo desde la raíz del proyecto:

```bash
# Contra entorno local (por defecto http://localhost:3000/api)
node simulador_plc.js

# Contra la API en producción
API_URL="[https://daw-proyecto-lamipredict.onrender.com/api](https://daw-proyecto-lamipredict.onrender.com/api)" node simulador_plc.js
```

---

## Autor

**Rubén Rojo Gutiérrez** — CFGS Desarrollo de Aplicaciones Web (DAW), CIFP Avilés.
