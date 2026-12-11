# Diccionario de Datos y Normalización (3FN) — LamiPredict

Este documento describe el esquema relacional implementado en **PostgreSQL** mediante **Prisma ORM**, compuesto por 6 entidades principales diseñadas para garantizar la trazabilidad unitaria de cada volumen de vidrio laminado.

---

## 1. Justificación de Tercera Forma Normal (3FN)

El modelo de datos cumple estrictamente con las tres primeras formas normales:

1. **Primera Forma Normal (1FN — Atomicidad):**
   * Todos los atributos de las seis tablas contienen valores atómicos e indivisibles (sin listas, arrays ni grupos repetitivos en una misma columna).
   * Cada tabla dispone de una clave primaria (`PK`) unívoca (`id_usuario`, `id_maquina`, `id_pieza`, `id_defecto`, `id_telemetria`, `id_registro`) y cada fila representa una instancia única.

2. **Segunda Forma Normal (2FN — Dependencia Funcional Completa):**
   * Al partir de un esquema en 1FN con claves primarias simples (`SERIAL` o `VARCHAR(50)`), no existen dependencias parciales respecto a parte de una clave compuesta.
   * La relación **N:M** entre `PIEZA` y `DEFECTO` (una pieza puede presentar múltiples defectos visuales y un mismo tipo de defecto puede aparecer en múltiples piezas) se resuelve mediante la tabla intermedia `REGISTRO_CALIDAD`, donde los atributos propios de la incidencia (`gravedad`, `observaciones`) dependen funcionalmente de la ocurrencia completa del registro (`id_registro`).

3. **Tercera Forma Normal (3FN — Eliminación de Dependencias Transitivas):**
   * Ningún atributo no clave depende transitivamente de la clave primaria a través de otro atributo no clave:
     * **Separación de `MAQUINA`:** Los datos descriptivos del equipo (`nombre`, `seccion`) se extraen de `TELEMETRIA` a su propia tabla. De lo contrario, `seccion` dependería transitivamente de `id_maquina` dentro de cada lectura telemétrica, generando redundancia masiva y anomalías de actualización.
     * **Separación de `DEFECTO`:** La tipificación y descripción técnica del catálogo (`nombre`, `descripcion`) se aíslan en `DEFECTO`, evitando repetir texto descriptivo en cada parte de `REGISTRO_CALIDAD`.
     * **Separación de `USUARIO`:** Los datos del operario (`nombre`, `email`, `rol`) residen exclusivamente en `USUARIO`, referenciándose mediante clave foránea `id_usuario` en `PIEZA`.
     * **Trazabilidad de materias primas en `PIEZA`:** `lote_vidrio_base` y `lote_pvb` dependen directamente de la identidad única del volumen ensamblado (`id_pieza`), mientras que las variables físicas instantáneas se vinculan a `TELEMETRIA` mediante `id_pieza` e `id_maquina`.

---

## 2. Tablas y Definición de Campos

### 2.1. `USUARIO`
Almacena las credenciales y el rol RBAC del personal autorizado.

| Campo | Tipo de Dato | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id_usuario` | `SERIAL` | `PK` | Identificador único autonumérico del usuario |
| `nombre` | `VARCHAR(100)` | `NOT NULL` | Nombre completo del trabajador |
| `email` | `VARCHAR(150)` | `UNIQUE, NOT NULL` | Correo electrónico corporativo (identificador de login) |
| `password_hash` | `VARCHAR(255)` | `NOT NULL` | Contraseña cifrada mediante `bcryptjs` (nunca expuesta en API) |
| `rol` | `VARCHAR(20)` | `NOT NULL, DEFAULT 'user'` | Rol RBAC asignado (`admin` o `user`) |

### 2.2. `MAQUINA`
Catálogo de equipos industriales que componen la línea de laminación.

| Campo | Tipo de Dato | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id_maquina` | `SERIAL` | `PK` | Identificador único del equipo industrial |
| `nombre` | `VARCHAR(100)` | `NOT NULL` | Denominación del equipo (ej. Lavadora, Sala Blanca, Horno) |
| `seccion` | `VARCHAR(50)` | `NOT NULL` | Área o tramo de la línea de producción |

### 2.3. `PIEZA`
Representa cada volumen unitario de vidrio laminado ensamblado en línea.

| Campo | Tipo de Dato | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id_pieza` | `VARCHAR(50)` | `PK` | Código identificador único del volumen físico ensamblado |
| `id_usuario` | `INTEGER` | `FK -> USUARIO(id_usuario) ON DELETE SET NULL` | Operario que confirma el ensamblado de la pieza |
| `programa_fabricacion` | `INTEGER` | `NOT NULL` | Número de orden o programa de fabricación |
| `numero_carro` | `INTEGER` | `NOT NULL` | Identificador del caballete/carro de apilado |
| `lote_vidrio_base` | `VARCHAR(100)` | `NOT NULL` | Lote de materia prima del vidrio flotado consumido |
| `lote_pvb` | `VARCHAR(100)` | `NOT NULL` | Lote de lámina intercalaria de polivinil butiral (PVB) |
| `timestamp` | `TIMESTAMP` | `NOT NULL, DEFAULT CURRENT_TIMESTAMP` | Fecha y hora de confirmación del ensamblado |

### 2.4. `DEFECTO`
Catálogo tipificado de anomalías visuales y estructurales detectables en inspección.

| Campo | Tipo de Dato | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id_defecto` | `SERIAL` | `PK` | Identificador único del tipo de defecto |
| `nombre` | `VARCHAR(100)` | `NOT NULL` | Nombre tipificado (ej. Burbuja, Arañazo, Delaminación) |
| `descripcion` | `TEXT` | `NULL` | Criterio técnico de inspección del defecto |

### 2.5. `TELEMETRIA`
Serie temporal de variables físicas capturadas por los sensores de línea (o simulador PLC).

| Campo | Tipo de Dato | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id_telemetria` | `SERIAL` | `PK` | Identificador único de la lectura telemétrica |
| `id_pieza` | `VARCHAR(50)` | `FK -> PIEZA(id_pieza) ON DELETE CASCADE` | Volumen físico asociado a la lectura (opcional si es estado general) |
| `id_maquina` | `INTEGER` | `FK -> MAQUINA(id_maquina) ON DELETE CASCADE` | Máquina origen de la lectura |
| `timestamp` | `TIMESTAMP` | `NOT NULL, DEFAULT CURRENT_TIMESTAMP` | Marca temporal exacta de captura |
| `receta_fabricacion` | `VARCHAR(100)` | `NOT NULL` | Receta o perfil térmico/mecánico activo |
| `temp_vidrio_base` | `DECIMAL(5,2)` | `NOT NULL` | Temperatura del vidrio en entrada (°C) |
| `velocidad_lavadora` | `DECIMAL(5,2)` | `NOT NULL` | Velocidad de avance de rodillos (m/min) |
| `temp_agua_lavadora` | `DECIMAL(5,2)` | `NOT NULL` | Temperatura del agua desmineralizada de lavado (°C) |
| `temp_entrada_sala_blanca` | `DECIMAL(5,2)` | `NOT NULL` | Temperatura del vidrio al acceder a sala blanca (°C) |
| `temp_ensamblado` | `DECIMAL(5,2)` | `NOT NULL` | Temperatura ambiente controlada en sala blanca (°C) |
| `humedad_ensamblado` | `DECIMAL(5,2)` | `NOT NULL` | Humedad relativa en sala blanca (%) |
| `presion_calandra_1` | `DECIMAL(5,2)` | `NOT NULL` | Presión ejercida por el primer par de rodillos calandradores (bar) |
| `presion_calandra_2` | `DECIMAL(5,2)` | `NOT NULL` | Presión ejercida por el segundo par de rodillos calandradores (bar) |
| `cantidad_polvo_intercalario` | `DECIMAL(5,2)` | `NOT NULL` | Dosificación de agente separador (g/m²) |
| `temp_horno` | `DECIMAL(5,2)` | `NOT NULL` | Temperatura de consigna en cámara de calentamiento (°C) |
| `resistencias_encendidas` | `INTEGER` | `NOT NULL` | Número de zonas/resistencias activas en horno |
| `temp_salida_horno` | `DECIMAL(5,2)` | `NOT NULL` | Temperatura superficial del vidrio a la salida del horno (°C) |

### 2.6. `REGISTRO_CALIDAD`
Tabla intermedia que materializa la relación **N:M** entre `PIEZA` y `DEFECTO` con atributos propios del parte de calidad.

| Campo | Tipo de Dato | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id_registro` | `SERIAL` | `PK` | Identificador único del parte de incidencia |
| `id_pieza` | `VARCHAR(50)` | `FK -> PIEZA(id_pieza) ON DELETE CASCADE` | Pieza física en la que se detecta el defecto |
| `id_defecto` | `INTEGER` | `FK -> DEFECTO(id_defecto) ON DELETE CASCADE` | Tipo de defecto asignado desde el catálogo |
| `gravedad` | `VARCHAR(20)` | `NOT NULL` | Severidad clasificada (`Leve`, `Grave`, `Rechazo`) |
| `observaciones` | `TEXT` | `NULL` | Comentarios adicionales del operario de control de calidad |