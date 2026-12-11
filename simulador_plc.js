// ==========================================
// SIMULADOR PLC - LAMIPREDICT (GEMELO DIGITAL)
// ==========================================

const API_BASE = (process.env.API_URL || 'http://localhost:3000/api').replace(/\/$/, '');
const API_TELEMETRIA = `${API_BASE}/telemetria`;
const API_PIEZAS = `${API_BASE}/piezas`;
const API_LOGIN = `${API_BASE}/auth/login`;

let tokenJWT = null;
const INTERVALO_PLC = 1000;

let pasandoVidrio = false;
let id_pieza_actual = null;
let contador_piezas = 1;
let tiempo_inicio_pieza = 0;

let id_maquina_activa = 2;
let velocidad_cinta_base = 12.0;
let receta_actual = '44.2_Claro';
let cantidad_polvo_fijo = 3.0;
let resistencias_base = 20;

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

function leerSensorConRuido(valorBase, variacionMaxima) {
  const ruido = (Math.random() * 2 - 1) * variacionMaxima;
  return parseFloat((valorBase + ruido).toFixed(1));
}

function calcularTempSalida(velocidadActual) {
  const VEL_REFERENCIA = 12.0;
  const TEMP_REFERENCIA = perfilesSensores.temp_salida_horno.idealConVidrio;
  const tempBaseAjustada = (VEL_REFERENCIA / velocidadActual) * TEMP_REFERENCIA;
  return leerSensorConRuido(tempBaseAjustada, perfilesSensores.temp_salida_horno.ruidoTermico);
}

async function iniciarSesionPLC() {
  try {
    console.log(`[PLC] Conectando con ${API_LOGIN}...`);
    const res = await fetch(API_LOGIN, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: process.env.PLC_EMAIL || 'admin@cifpaviles.es',
        password: process.env.PLC_PASSWORD || 'Admin1234!',
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(`Login fallido (${res.status}): ${JSON.stringify(data)}`);
    }

    tokenJWT =
      data.token ||
      data.accessToken ||
      data.data?.token ||
      data.data?.accessToken ||
      null;

    if (!tokenJWT) {
      throw new Error(`La respuesta no contiene token JWT: ${JSON.stringify(data)}`);
    }

    console.log('[PLC] Sesión JWT iniciada correctamente.\n');
  } catch (error) {
    console.error('[PLC] No se pudo autenticar el simulador:', error.message);
    process.exit(1);
  }
}

async function enviarDatosPLC() {
  const lecturas = {};
  let segundosEnLinea = 0;

  if (pasandoVidrio) {
    segundosEnLinea = (Date.now() - tiempo_inicio_pieza) / 1000;
    if (segundosEnLinea > 10) {
      console.log(`[PLC] Pieza ${id_pieza_actual} finalizó su recorrido.`);
      pasandoVidrio = false;
      id_pieza_actual = null;
    }
  }

  if (pasandoVidrio) {
    lecturas.temp_vidrio_base = leerSensorConRuido(perfilesSensores.temp_vidrio_base.idealConVidrio, perfilesSensores.temp_vidrio_base.ruidoTermico);
    lecturas.velocidad_lavadora = leerSensorConRuido(perfilesSensores.velocidad_lavadora.idealConVidrio, perfilesSensores.velocidad_lavadora.ruidoTermico);
    lecturas.temp_agua_lavadora = leerSensorConRuido(perfilesSensores.temp_agua_lavadora.idealConVidrio, perfilesSensores.temp_agua_lavadora.ruidoTermico);
    lecturas.temp_ensamblado = leerSensorConRuido(perfilesSensores.temp_ensamblado.idealConVidrio, perfilesSensores.temp_ensamblado.ruidoTermico);
    lecturas.humedad_ensamblado = leerSensorConRuido(perfilesSensores.humedad_ensamblado.idealConVidrio, perfilesSensores.humedad_ensamblado.ruidoTermico);
    lecturas.temp_horno = leerSensorConRuido(perfilesSensores.temp_horno.idealConVidrio, perfilesSensores.temp_horno.ruidoTermico);
    lecturas.resistencias_encendidas = Math.round(resistencias_base + (Math.random() * 2 - 1));

    lecturas.temp_entrada_sala_blanca =
      segundosEnLinea >= 2 && segundosEnLinea <= 4
        ? leerSensorConRuido(perfilesSensores.temp_entrada_sala_blanca.idealConVidrio, perfilesSensores.temp_entrada_sala_blanca.ruidoTermico)
        : leerSensorConRuido(perfilesSensores.temp_entrada_sala_blanca.enVacio, perfilesSensores.temp_entrada_sala_blanca.ruidoTermico);

    lecturas.presion_calandra_1 =
      segundosEnLinea >= 5 && segundosEnLinea <= 7
        ? leerSensorConRuido(perfilesSensores.presion_calandra_1.idealConVidrio, perfilesSensores.presion_calandra_1.ruidoTermico)
        : perfilesSensores.presion_calandra_1.enVacio;

    lecturas.presion_calandra_2 =
      segundosEnLinea >= 6 && segundosEnLinea <= 8
        ? leerSensorConRuido(perfilesSensores.presion_calandra_2.idealConVidrio, perfilesSensores.presion_calandra_2.ruidoTermico)
        : perfilesSensores.presion_calandra_2.enVacio;

    lecturas.temp_salida_horno =
      segundosEnLinea >= 8 && segundosEnLinea <= 10
        ? calcularTempSalida(velocidad_cinta_base)
        : leerSensorConRuido(perfilesSensores.temp_salida_horno.enVacio, 1.0);
  } else {
    lecturas.temp_vidrio_base = leerSensorConRuido(perfilesSensores.temp_vidrio_base.enVacio, perfilesSensores.temp_vidrio_base.ruidoTermico);
    lecturas.velocidad_lavadora = perfilesSensores.velocidad_lavadora.enVacio;
    lecturas.temp_agua_lavadora = leerSensorConRuido(perfilesSensores.temp_agua_lavadora.enVacio, perfilesSensores.temp_agua_lavadora.ruidoTermico);
    lecturas.temp_entrada_sala_blanca = leerSensorConRuido(perfilesSensores.temp_entrada_sala_blanca.enVacio, perfilesSensores.temp_entrada_sala_blanca.ruidoTermico);
    lecturas.temp_ensamblado = leerSensorConRuido(perfilesSensores.temp_ensamblado.enVacio, perfilesSensores.temp_ensamblado.ruidoTermico);
    lecturas.humedad_ensamblado = leerSensorConRuido(perfilesSensores.humedad_ensamblado.enVacio, perfilesSensores.humedad_ensamblado.ruidoTermico);
    lecturas.presion_calandra_1 = perfilesSensores.presion_calandra_1.enVacio;
    lecturas.presion_calandra_2 = perfilesSensores.presion_calandra_2.enVacio;
    lecturas.temp_horno = leerSensorConRuido(perfilesSensores.temp_horno.enVacio, 1.0);
    lecturas.temp_salida_horno = leerSensorConRuido(perfilesSensores.temp_salida_horno.enVacio, 1.0);
    lecturas.resistencias_encendidas = 5;
  }

  const payload = {
    id_maquina: id_maquina_activa,
    id_pieza: id_pieza_actual,
    receta_fabricacion: receta_actual,
    temp_vidrio_base: lecturas.temp_vidrio_base,
    velocidad_lavadora: lecturas.velocidad_lavadora,
    temp_agua_lavadora: lecturas.temp_agua_lavadora,
    temp_entrada_sala_blanca: lecturas.temp_entrada_sala_blanca,
    temp_ensamblado: lecturas.temp_ensamblado,
    humedad_ensamblado: lecturas.humedad_ensamblado,
    presion_calandra_1: lecturas.presion_calandra_1,
    presion_calandra_2: lecturas.presion_calandra_2,
    temp_horno: lecturas.temp_horno,
    resistencias_encendidas: lecturas.resistencias_encendidas,
    temp_salida_horno: lecturas.temp_salida_horno,
    cantidad_polvo_intercalario: cantidad_polvo_fijo,
  };

  try {
    const respuesta = await fetch(API_TELEMETRIA, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${tokenJWT}`,
      },
      body: JSON.stringify(payload),
    });

    if (respuesta.ok) {
      const estado = pasandoVidrio ? `T+${Math.floor(segundosEnLinea)}s` : 'VACÍO';
      console.log(
        `[PLC] Datos OK -> [${estado}] Pieza: ${id_pieza_actual || '-'} | S.Blanca: ${lecturas.temp_entrada_sala_blanca}ºC | Horno Salida: ${lecturas.temp_salida_horno}ºC`
      );
    } else {
      const detalle = await respuesta.text();
      console.error(`[PLC] Error servidor (${respuesta.status}): ${detalle}`);
      if (respuesta.status === 401) await iniciarSesionPLC();
    }
  } catch (error) {
    console.error('[PLC] Error de conexión:', error.message);
  }
}

async function generarNuevaPieza() {
  const loteSesion = Math.floor(Date.now() / 1000).toString().slice(-4);
  const nuevoId = `PROD-${loteSesion}-${contador_piezas.toString().padStart(3, '0')}`;

  console.log(`\n=========================================`);
  console.log(`[ERP] Orden de fabricación: ${nuevoId}`);

  try {
    const respuestaPieza = await fetch(API_PIEZAS, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${tokenJWT}`,
      },
      body: JSON.stringify({
        id_pieza: nuevoId,
        programa_fabricacion: 1045,
        numero_carro: 12,
        lote_vidrio_base: 'LOTE-V-8890',
        lote_pvb: 'PVB-EASTMAN-004',
      }),
    });

    if (respuestaPieza.ok) {
      console.log(`[ERP] Pieza ${nuevoId} registrada en base de datos.`);
      id_pieza_actual = nuevoId;
      pasandoVidrio = true;
      tiempo_inicio_pieza = Date.now();
      contador_piezas++;
    } else {
      const detalle = await respuestaPieza.text();
      console.error(`[ERP] Error al registrar pieza (${respuestaPieza.status}): ${detalle}`);
      pasandoVidrio = false;
      id_pieza_actual = null;
      if (respuestaPieza.status === 401) await iniciarSesionPLC();
    }
  } catch (error) {
    console.error('[ERP] Error de red al crear pieza:', error.message);
  }
}

async function arrancarSistema() {
  console.log('Iniciando Gemelo Digital PLC - LamiPredict...');
  await iniciarSesionPLC();

  console.log('Esperando inicio de producción...\n');
  setInterval(enviarDatosPLC, INTERVALO_PLC);
  setInterval(generarNuevaPieza, 15000);
  setTimeout(generarNuevaPieza, 2000);
}

arrancarSistema();