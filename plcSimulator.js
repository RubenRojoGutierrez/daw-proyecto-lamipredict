// ==========================================
// GEMELO DIGITAL INTEGRADO - LAMIPREDICT
// ==========================================
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const INTERVALO_PLC_MS = 2000;
const INTERVALO_PIEZA_MS = 16000;

let pasandoVidrio = false;
let idPiezaActual = null;
let contadorPiezas = 1;
let tiempoInicioPieza = 0;
let idMaquinaActiva = null;

const velocidadCintaBase = 12.0;
const recetaActual = '44.2_Claro';
const cantidadPolvoFijo = 3.0;
const resistenciasBase = 20;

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

async function resolverMaquinaActiva() {
  const maquina =
    (await prisma.maquina.findUnique({ where: { id_maquina: 2 } }).catch(() => null)) ||
    (await prisma.maquina.findFirst());

  if (!maquina) {
    console.warn('[PLC-AUTO] No hay máquinas registradas en BD; simulación en espera.');
    return null;
  }
  return maquina.id_maquina;
}

async function generarNuevaPieza() {
  try {
    if (!idMaquinaActiva) {
      idMaquinaActiva = await resolverMaquinaActiva();
      if (!idMaquinaActiva) return;
    }

    const loteSesion = Math.floor(Date.now() / 1000).toString().slice(-4);
    const nuevoId = `PROD-${loteSesion}-${contadorPiezas.toString().padStart(3, '0')}`;

    await prisma.pieza.create({
      data: {
        id_pieza: nuevoId,
        programa_fabricacion: 1045,
        numero_carro: 12,
        lote_vidrio_base: 'LOTE-V-8890',
        lote_pvb: 'PVB-EASTMAN-004',
      },
    });

    idPiezaActual = nuevoId;
    pasandoVidrio = true;
    tiempoInicioPieza = Date.now();
    contadorPiezas++;

    // Mantiene la tabla de telemetría ligera en el plan gratuito de Neon
    if (contadorPiezas % 25 === 0) {
      const antiguas = await prisma.telemetria.findMany({
        select: { id_telemetria: true },
        orderBy: { id_telemetria: 'desc' },
        skip: 1500,
      });
      if (antiguas.length > 0) {
        await prisma.telemetria.deleteMany({
          where: { id_telemetria: { in: antiguas.map((r) => r.id_telemetria) } },
        });
      }
    }
  } catch (error) {
    console.error('[PLC-AUTO] Error creando pieza:', error.message);
    pasandoVidrio = false;
    idPiezaActual = null;
  }
}

async function registrarCicloTelemetria() {
  try {
    if (!idMaquinaActiva) {
      idMaquinaActiva = await resolverMaquinaActiva();
      if (!idMaquinaActiva) return;
    }

    const lecturas = {};
    let segundosEnLinea = 0;

    if (pasandoVidrio) {
      segundosEnLinea = (Date.now() - tiempoInicioPieza) / 1000;
      if (segundosEnLinea > 10) {
        pasandoVidrio = false;
        idPiezaActual = null;
      }
    }

    if (pasandoVidrio) {
      lecturas.temp_vidrio_base = leerSensorConRuido(perfilesSensores.temp_vidrio_base.idealConVidrio, perfilesSensores.temp_vidrio_base.ruidoTermico);
      lecturas.velocidad_lavadora = leerSensorConRuido(perfilesSensores.velocidad_lavadora.idealConVidrio, perfilesSensores.velocidad_lavadora.ruidoTermico);
      lecturas.temp_agua_lavadora = leerSensorConRuido(perfilesSensores.temp_agua_lavadora.idealConVidrio, perfilesSensores.temp_agua_lavadora.ruidoTermico);
      lecturas.temp_ensamblado = leerSensorConRuido(perfilesSensores.temp_ensamblado.idealConVidrio, perfilesSensores.temp_ensamblado.ruidoTermico);
      lecturas.humedad_ensamblado = leerSensorConRuido(perfilesSensores.humedad_ensamblado.idealConVidrio, perfilesSensores.humedad_ensamblado.ruidoTermico);
      lecturas.temp_horno = leerSensorConRuido(perfilesSensores.temp_horno.idealConVidrio, perfilesSensores.temp_horno.ruidoTermico);
      lecturas.resistencias_encendidas = Math.round(resistenciasBase + (Math.random() * 2 - 1));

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
          ? calcularTempSalida(velocidadCintaBase)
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

    await prisma.telemetria.create({
      data: {
        id_maquina: idMaquinaActiva,
        id_pieza: idPiezaActual,
        receta_fabricacion: recetaActual,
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
        cantidad_polvo_intercalario: cantidadPolvoFijo,
      },
    });
  } catch (error) {
    console.error('[PLC-AUTO] Error registrando telemetría:', error.message);
  }
}

function iniciarSimuladorInterno() {
  if (process.env.AUTO_SIMULATOR === 'false') {
    console.log('[PLC-AUTO] Simulador interno desactivado por configuración (AUTO_SIMULATOR=false).');
    return;
  }

  console.log('[PLC-AUTO] Gemelo digital integrado activo (ciclo cada 2s).');
  setTimeout(() => {
    generarNuevaPieza();
    setInterval(registrarCicloTelemetria, INTERVALO_PLC_MS);
    setInterval(generarNuevaPieza, INTERVALO_PIEZA_MS);
  }, 4000);
}

module.exports = { iniciarSimuladorInterno };