// ============================================================
// 1. CONFIGURACIÓN Y PARÁMETROS DEL GEMELO DIGITAL (EDGE/OT)
// ============================================================

// 1.1. Endpoints REST derivados de la URL base (sin barras finales)
const API_BASE = (process.env.API_URL || 'http://localhost:3000/api').replace(/\/+$/, '');
const API_LOGIN = `${API_BASE}/auth/login`;
const API_PIEZAS = `${API_BASE}/piezas`;
const API_TELEMETRIA = `${API_BASE}/telemetria`;

// 1.2. Credenciales y estación activa configurables por entorno
const PLC_EMAIL = process.env.PLC_EMAIL || 'admin@cifpaviles.es';
const PLC_PASSWORD = process.env.PLC_PASSWORD || 'Admin1234!';
const maquinaEnv = Number.parseInt(process.env.PLC_MAQUINA_ID || '2', 10);
const ID_MAQUINA_ACTIVA = Number.isInteger(maquinaEnv) && maquinaEnv > 0 ? maquinaEnv : 2;

// 1.3. Cadencias de muestreo, ciclo de fabricación y tiempos de espera HTTP
const INTERVALO_PLC_MS = 1000;
const INTERVALO_PIEZA_MS = 15000;
const RETRASO_INICIAL_MS = 2000;
const TIMEOUT_LOGIN_MS = 45000; // Margen amplio para arranque en frío en Render
const TIMEOUT_PETICION_MS = 10000;

// ============================================================
// 2. ESTADO EN MEMORIA Y PERFILES DE SENSORES
// ============================================================

// 2.1. Estado de sesión JWT y bloqueos contra peticiones solapadas
let tokenJWT = null;
let promesaLogin = null;
let enviandoTelemetria = false;
let creandoPieza = false;

// 2.2. Estado físico del paso de lámina y parámetros base de receta
let pasandoVidrio = false;
let idPiezaActual = null;
let contadorPiezas = 1;
let tiempoInicioPieza = 0;

const velocidadCintaBase = 12.0;
const recetaActual = '44.2_Claro';
const cantidadPolvoFijo = 3.0;
const resistenciasBase = 20;

// 2.3. Referencias de temporizadores para permitir cierre limpio
let timerTelemetria = null;
let timerPiezas = null;
let timerArranqueInicial = null;

// 2.4. Perfiles nominales y ruido térmico de cada variable de proceso
const perfilesSensores = {
  temp_vidrio_base: { enVacio: 18.0, idealConVidrio: 18.0, ruidoTermico: 0.2 },
  velocidad_lavadora: { enVacio: 0.0, idealConVidrio: 22.0, ruidoTermico: 0.1 },
  temp_agua_lavadora: { enVacio: 25.0, idealConVidrio: 30.0, ruidoTermico: 0.1 },
  temp_entrada_sala_blanca: { enVacio: 20.0, idealConVidrio: 24.0, ruidoTermico: 0.1 },
  temp_ensamblado: { enVacio: 16.0, idealConVidrio: 16.0, ruidoTermico: 0.1 },
  humedad_ensamblado: { enVacio: 26.0, idealConVidrio: 26.0, ruidoTermico: 0.2 },
  presion_calandra_1: { enVacio: 0.0, idealConVidrio: 9.7, ruidoTermico: 0.1 },
  presion_calandra_2: { enVacio: 0.0, idealConVidrio: 21.7, ruidoTermico: 0.1 },
  temp_horno: { enVacio: 150.0, idealConVidrio: 220.0, ruidoTermico: 0.15 },
  temp_salida_horno: { enVacio: 40.0, idealConVidrio: 55.0, ruidoTermico: 0.1 },
};

// ============================================================
// 3. UTILIDADES DE SIMULACIÓN FÍSICA
// ============================================================

// 3.1. Genera una lectura con ruido aleatorio acotado a un decimal
function leerSensorConRuido(valorBase, variacionMaxima) {
  const ruido = (Math.random() * 2 - 1) * variacionMaxima;
  return Number.parseFloat((valorBase + ruido).toFixed(1));
}

// 3.2. Calcula la temperatura de salida del horno inversamente proporcional a la velocidad
function calcularTempSalida(velocidadActual) {
  const VEL_REFERENCIA = 12.0;
  const TEMP_REFERENCIA = perfilesSensores.temp_salida_horno.idealConVidrio;
  const tempBaseAjustada = (VEL_REFERENCIA / velocidadActual) * TEMP_REFERENCIA;
  return leerSensorConRuido(tempBaseAjustada, perfilesSensores.temp_salida_horno.ruidoTermico);
}

// 3.3. Construye el vector de lecturas según haya vidrio en línea o estado en vacío
function construirLecturas(conVidrio, segundosEnLinea) {
  if (!conVidrio) {
    return {
      temp_vidrio_base: leerSensorConRuido(perfilesSensores.temp_vidrio_base.enVacio, perfilesSensores.temp_vidrio_base.ruidoTermico),
      velocidad_lavadora: perfilesSensores.velocidad_lavadora.enVacio,
      temp_agua_lavadora: leerSensorConRuido(perfilesSensores.temp_agua_lavadora.enVacio, perfilesSensores.temp_agua_lavadora.ruidoTermico),
      temp_entrada_sala_blanca: leerSensorConRuido(perfilesSensores.temp_entrada_sala_blanca.enVacio, perfilesSensores.temp_entrada_sala_blanca.ruidoTermico),
      temp_ensamblado: leerSensorConRuido(perfilesSensores.temp_ensamblado.enVacio, perfilesSensores.temp_ensamblado.ruidoTermico),
      humedad_ensamblado: leerSensorConRuido(perfilesSensores.humedad_ensamblado.enVacio, perfilesSensores.humedad_ensamblado.ruidoTermico),
      presion_calandra_1: perfilesSensores.presion_calandra_1.enVacio,
      presion_calandra_2: perfilesSensores.presion_calandra_2.enVacio,
      temp_horno: leerSensorConRuido(perfilesSensores.temp_horno.enVacio, 1.0),
      temp_salida_horno: leerSensorConRuido(perfilesSensores.temp_salida_horno.enVacio, 1.0),
      resistencias_encendidas: 5,
    };
  }

  return {
    temp_vidrio_base: leerSensorConRuido(perfilesSensores.temp_vidrio_base.idealConVidrio, perfilesSensores.temp_vidrio_base.ruidoTermico),
    velocidad_lavadora: leerSensorConRuido(perfilesSensores.velocidad_lavadora.idealConVidrio, perfilesSensores.velocidad_lavadora.ruidoTermico),
    temp_agua_lavadora: leerSensorConRuido(perfilesSensores.temp_agua_lavadora.idealConVidrio, perfilesSensores.temp_agua_lavadora.ruidoTermico),
    temp_ensamblado: leerSensorConRuido(perfilesSensores.temp_ensamblado.idealConVidrio, perfilesSensores.temp_ensamblado.ruidoTermico),
    humedad_ensamblado: leerSensorConRuido(perfilesSensores.humedad_ensamblado.idealConVidrio, perfilesSensores.humedad_ensamblado.ruidoTermico),
    temp_horno: leerSensorConRuido(perfilesSensores.temp_horno.idealConVidrio, perfilesSensores.temp_horno.ruidoTermico),
    resistencias_encendidas: Math.round(resistenciasBase + (Math.random() * 2 - 1)),

    // 3.3.1. Paso secuencial por estaciones (sala blanca -> calandras -> salida horno)
    temp_entrada_sala_blanca:
      segundosEnLinea >= 2 && segundosEnLinea <= 4
        ? leerSensorConRuido(perfilesSensores.temp_entrada_sala_blanca.idealConVidrio, perfilesSensores.temp_entrada_sala_blanca.ruidoTermico)
        : leerSensorConRuido(perfilesSensores.temp_entrada_sala_blanca.enVacio, perfilesSensores.temp_entrada_sala_blanca.ruidoTermico),

    presion_calandra_1:
      segundosEnLinea >= 5 && segundosEnLinea <= 7
        ? leerSensorConRuido(perfilesSensores.presion_calandra_1.idealConVidrio, perfilesSensores.presion_calandra_1.ruidoTermico)
        : perfilesSensores.presion_calandra_1.enVacio,

    presion_calandra_2:
      segundosEnLinea >= 6 && segundosEnLinea <= 8
        ? leerSensorConRuido(perfilesSensores.presion_calandra_2.idealConVidrio, perfilesSensores.presion_calandra_2.ruidoTermico)
        : perfilesSensores.presion_calandra_2.enVacio,

    temp_salida_horno:
      segundosEnLinea >= 8 && segundosEnLinea <= 10
        ? calcularTempSalida(velocidadCintaBase)
        : leerSensorConRuido(perfilesSensores.temp_salida_horno.enVacio, 1.0),
  };
}

// ============================================================
// 4. AUTENTICACIÓN JWT Y CLIENTE HTTP CONTRA LA API REST
// ============================================================

// 4.1. Inicio/renovación de sesión con bloqueo single-flight (evita logins duplicados)
async function iniciarSesionPLC(salirSiFalla = false) {
  if (promesaLogin) {
    return promesaLogin;
  }

  promesaLogin = (async () => {
    try {
      console.log(`[PLC] Conectando con ${API_LOGIN}...`);
      const res = await fetch(API_LOGIN, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: PLC_EMAIL,
          password: PLC_PASSWORD,
        }),
        signal: AbortSignal.timeout(TIMEOUT_LOGIN_MS),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(`Login fallido (${res.status}): ${JSON.stringify(data)}`);
      }

      const tokenRecibido =
        data.token ||
        data.accessToken ||
        data.data?.token ||
        data.data?.accessToken ||
        null;

      if (!tokenRecibido) {
        throw new Error(`La respuesta no contiene token JWT: ${JSON.stringify(data)}`);
      }

      tokenJWT = tokenRecibido;
      console.log('[PLC] Sesión JWT iniciada correctamente.\n');
      return true;
    } catch (error) {
      tokenJWT = null;
      console.error('[PLC] No se pudo autenticar el simulador:', error.message);
      if (salirSiFalla) {
        process.exit(1);
      }
      return false;
    }
  })().finally(() => {
    promesaLogin = null;
  });

  return promesaLogin;
}

// 4.2. Petición POST autenticada con Bearer JWT, timeout y lectura de error
async function enviarPostAutenticado(url, payload) {
  return fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenJWT}`,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(TIMEOUT_PETICION_MS),
  });
}

// ============================================================
// 5. CICLOS DE TELEMETRÍA Y ÓRDENES DE FABRICACIÓN
// ============================================================

// 5.1. Envío periódico de lecturas de sensores (POST /api/telemetria)
async function enviarDatosPLC() {
  if (enviandoTelemetria) {
    return;
  }

  enviandoTelemetria = true;
  try {
    // 5.1.1. Reintento automático si no hay token activo
    if (!tokenJWT) {
      const ok = await iniciarSesionPLC(false);
      if (!ok) return;
    }

    // 5.1.2. Actualización del estado de recorrido de la pieza en línea
    let segundosEnLinea = 0;
    if (pasandoVidrio) {
      segundosEnLinea = (Date.now() - tiempoInicioPieza) / 1000;
      if (segundosEnLinea > 10) {
        console.log(`[PLC] Pieza ${idPiezaActual} finalizó su recorrido.`);
        pasandoVidrio = false;
        idPiezaActual = null;
      }
    }

    // 5.1.3. Composición del payload de telemetría
    const lecturas = construirLecturas(pasandoVidrio, segundosEnLinea);
    const payload = {
      id_maquina: ID_MAQUINA_ACTIVA,
      id_pieza: idPiezaActual,
      receta_fabricacion: recetaActual,
      ...lecturas,
      cantidad_polvo_intercalario: cantidadPolvoFijo,
    };

    // 5.1.4. Envío HTTP y gestión de respuestas/expiración de sesión
    const respuesta = await enviarPostAutenticado(API_TELEMETRIA, payload);

    if (respuesta.ok) {
      const estado = pasandoVidrio ? `T+${Math.floor(segundosEnLinea)}s` : 'VACÍO';
      console.log(
        `[PLC] Datos OK -> [${estado}] Pieza: ${idPiezaActual || '-'} | S.Blanca: ${lecturas.temp_entrada_sala_blanca}ºC | Horno Salida: ${lecturas.temp_salida_horno}ºC`
      );
    } else {
      const detalle = await respuesta.text();
      console.error(`[PLC] Error servidor (${respuesta.status}): ${detalle}`);
      if (respuesta.status === 401) {
        tokenJWT = null;
        await iniciarSesionPLC(false);
      }
    }
  } catch (error) {
    console.error('[PLC] Error de conexión:', error.message);
  } finally {
    enviandoTelemetria = false;
  }
}

// 5.2. Generación periódica de órdenes de fabricación (POST /api/piezas)
async function generarNuevaPieza() {
  if (creandoPieza) {
    return;
  }

  creandoPieza = true;
  try {
    // 5.2.1. Reintento automático si no hay token activo
    if (!tokenJWT) {
      const ok = await iniciarSesionPLC(false);
      if (!ok) return;
    }

    // 5.2.2. Construcción del identificador único de lote y orden
    const loteSesion = Math.floor(Date.now() / 1000).toString().slice(-4);
    const nuevoId = `PROD-${loteSesion}-${contadorPiezas.toString().padStart(3, '0')}`;

    console.log('\n=========================================');
    console.log(`[ERP] Orden de fabricación: ${nuevoId}`);

    // 5.2.3. Alta de pieza en API (el backend debe resolver id_usuario desde el JWT)
    const respuestaPieza = await enviarPostAutenticado(API_PIEZAS, {
      id_pieza: nuevoId,
      programa_fabricacion: 1045,
      numero_carro: 12,
      lote_vidrio_base: 'LOTE-V-8890',
      lote_pvb: 'PVB-EASTMAN-004',
    });

    if (respuestaPieza.ok) {
      console.log(`[ERP] Pieza ${nuevoId} registrada en base de datos.`);
      idPiezaActual = nuevoId;
      pasandoVidrio = true;
      tiempoInicioPieza = Date.now();
      contadorPiezas++;
    } else {
      const detalle = await respuestaPieza.text();
      console.error(`[ERP] Error al registrar pieza (${respuestaPieza.status}): ${detalle}`);
      pasandoVidrio = false;
      idPiezaActual = null;
      if (respuestaPieza.status === 401) {
        tokenJWT = null;
        await iniciarSesionPLC(false);
      }
    }
  } catch (error) {
    console.error('[ERP] Error de red al crear pieza:', error.message);
  } finally {
    creandoPieza = false;
  }
}

// ============================================================
// 6. ARRANQUE Y APAGADO CONTROLADO DEL SIMULADOR
// ============================================================

// 6.1. Autenticación inicial y arranque de temporizadores
async function arrancarSistema() {
  console.log(`Iniciando Gemelo Digital PLC Externo - LamiPredict (Máquina ${ID_MAQUINA_ACTIVA})...`);
  await iniciarSesionPLC(true);

  console.log('Esperando inicio de producción...\n');
  timerTelemetria = setInterval(enviarDatosPLC, INTERVALO_PLC_MS);
  timerPiezas = setInterval(generarNuevaPieza, INTERVALO_PIEZA_MS);
  timerArranqueInicial = setTimeout(generarNuevaPieza, RETRASO_INICIAL_MS);
}

// 6.2. Limpieza de temporizadores ante interrupción manual (Ctrl + C) o señal de parada
function cerrarSimulador(senal) {
  console.log(`\n[PLC] Señal ${senal} recibida. Deteniendo simulador externo...`);
  clearInterval(timerTelemetria);
  clearInterval(timerPiezas);
  clearTimeout(timerArranqueInicial);
  process.exit(0);
}

process.on('SIGINT', () => cerrarSimulador('SIGINT'));
process.on('SIGTERM', () => cerrarSimulador('SIGTERM'));

// 6.3. Punto de entrada
arrancarSistema();