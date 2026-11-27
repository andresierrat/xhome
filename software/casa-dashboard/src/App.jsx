import { useEffect, useRef, useState } from "react";
import { getJSON, controlarLed, controlarBuzzer, controlarOled, controlarPuerta, configurarCalor} from "./api";
import Tarjetas from "./components/Tarjetas";
import ControlActuador from "./components/ControlActuador";
import GraficaLinea from "./components/GraficaLinea";
import Icono from "./components/Icono";
import { SENSORES, LIMITES_INICIALES, fechaLectura, lecturaReciente } from "./sensores";

const CADA_MS = 5000;
const VISTAS = ["Fecha, hora y bienvenida", "Temperatura", "Presión", "Distancia", "Calidad del aire · MQ-135", "Iluminación", "Lluvia"];
// El ejemplo es local: no guarda datos ni envia ordenes a la casa.
function lecturasEjemplo() {
  const fecha = new Date();
  const local = new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60000).toISOString().slice(0, 19);
  return SENSORES.map((s, i) => ({ id_sensor: s.id, nombre: s.modelo, unidad: s.unidad, fecha_hora: local, valor: [25.6, 805.2, 145, 380, 650, 0][i] }));
}
export default function App() {
  const [ultimas, setUltimas] = useState([]);
  const [lecturas, setLecturas] = useState([]);
  // Guarda los ultimos estados reportados por los actuadores.
  const [estadosActuadores, setEstadosActuadores] = useState([]);
  const [errorEstados, setErrorEstados] = useState("");
  const [cargandoEstados, setCargandoEstados] = useState(true);
  const [idSensor, setIdSensor] = useState(1);
  const [errorLecturas, setErrorLecturas] = useState("");
  const [errorHistorial, setErrorHistorial] = useState("");
  const [cargando, setCargando] = useState(true);
  const [limites, setLimites] = useState(LIMITES_INICIALES);
  // Conserva lo escrito mientras las tarjetas usan la ultima configuracion valida.
  const [valoresLimites, setValoresLimites] = useState(() => ({
    frio: String(LIMITES_INICIALES.frio), calor: String(LIMITES_INICIALES.calor),
    luzBaja: String(LIMITES_INICIALES.luzBaja), luzAlta: String(LIMITES_INICIALES.luzAlta),
  }));
  const [errorLimites, setErrorLimites] = useState(null);
  const [ahora, setAhora] = useState(() => Date.now());
  const [ejemplo, setEjemplo] = useState(false);
  const [vista, setVista] = useState(1);
  const [pendienteOled, setPendienteOled] = useState(null);
  const [enviandoOled, setEnviandoOled] = useState(false);
  const [mensajeOled, setMensajeOled] = useState("");
  const bloqueoOled = useRef(false);

  // Controla el envio del limite de calor al Arduino.
  const [enviandoConfiguracion, setEnviandoConfiguracion] = useState(false);
  const [mensajeConfiguracion, setMensajeConfiguracion] = useState("");
  const [errorConfiguracion, setErrorConfiguracion] = useState(false);
  const bloqueoConfiguracion = useRef(false);

  // Consulta las lecturas sin mezclar sus errores con los de los controles.
  useEffect(() => {
    let activo = true;
    let consultando = false;
    async function cargar() {
      if (consultando) return;
      consultando = true;
      try {
        const filas = await getJSON("/lecturas/ultimas");
        if (activo) { setUltimas(filas); setErrorLecturas(""); }
      } catch {
        if (activo) setErrorLecturas("No se pudieron actualizar las lecturas. Comprueba que la API esté encendida.");
      } finally {
        if (activo) setCargando(false);
        consultando = false;
      }
    }
    cargar();
    const timer = setInterval(cargar, CADA_MS);
    const reloj = setInterval(() => setAhora(Date.now()), 1000);
    return () => { activo = false; clearInterval(timer); clearInterval(reloj); };
  }, []);

  // Consulta los estados registrados sin modificar la base de datos.
  useEffect(() => {
    let activo = true;
    let consultando = false;
    async function cargarEstados() {
      if (consultando) return;
      consultando = true;
      try {
        const filas = await getJSON("/estados/ultimos");
        if (activo) {
          setEstadosActuadores(filas);
          setErrorEstados("");
        }
      } catch {
        if (activo) setErrorEstados("No se pudieron consultar los estados. Se conservan los últimos reportes disponibles; los controles quedan deshabilitados hasta recuperar la consulta.");
      } finally {
        if (activo) setCargandoEstados(false);
        consultando = false;
      }
    }
    cargarEstados();
    const timer = setInterval(cargarEstados, CADA_MS);
    return () => { activo = false; clearInterval(timer); };
  }, []);

  // Usa el historial existente y descarta respuestas del sensor anterior.
  useEffect(() => {
    let activo = true;
    let consultando = false;
    async function cargar() {
      if (consultando) return;
      consultando = true;
      try {
        const filas = await getJSON(`/lecturas?sensor=${idSensor}&limite=96`);
        if (activo) { setLecturas(filas); setErrorHistorial(""); }
      } catch {
        if (activo) setErrorHistorial("No se pudo actualizar el historial de esta medición.");
      } finally { consultando = false; }
    }
    cargar();
    const timer = setInterval(cargar, CADA_MS);
    return () => { activo = false; clearInterval(timer); };
  }, [idSensor]);

  const mostradas = ejemplo ? lecturasEjemplo() : ultimas;
  const configuracion = SENSORES.find((s) => s.id === idSensor);
  const reporteActuador = (id) => estadosActuadores.find((e) => e.id_actuador === id);
  const reporteOled = reporteActuador(6);
  const vistaReportada = Number(reporteOled?.estado);
  const firmaOled = reporteOled ? `${reporteOled.estado}|${reporteOled.fecha_hora}` : "";
  const oledConfirmada = pendienteOled !== null && (pendienteOled.confirmada
    || (!ejemplo && vistaReportada === pendienteOled.vista && firmaOled !== pendienteOled.reporteAnterior));
  if (pendienteOled !== null && !pendienteOled.confirmada && oledConfirmada) {
    setPendienteOled({ ...pendienteOled, confirmada: true });
  }
  const esperandoOled = pendienteOled !== null && !oledConfirmada && ahora - pendienteOled.enviadoEn < 20000;
  const oledAgotada = pendienteOled !== null && !oledConfirmada && !esperandoOled;
  const cargandoOled = !mensajeOled && (enviandoOled || esperandoOled);
  const errorOled = mensajeOled || (oledAgotada ? "No se recibió la confirmación. Intenta otra vez." : "");
  const nombreVistaReportada = reporteOled && vistaReportada >= 1 && vistaReportada <= 7 ? VISTAS[vistaReportada - 1] : null;
  const historial = ejemplo ? Array.from({ length: 12 }, (_, i) => ({ fecha_hora: new Date(ahora - (11 - i) * 60000).toISOString(), valor: [25.6, 805.2, 145, 380, 650, 0][idSensor - 1] + (idSensor === 6 ? 0 : Math.sin(i) * (idSensor === 1 ? 1.5 : 12)) })) : lecturas;
  const valores = historial.map((l) => Number(l.valor)).filter(Number.isFinite);
  const fechas = mostradas.map((l) => fechaLectura(l.fecha_hora)?.getTime()).filter(Number.isFinite);
  const ultimaFecha = fechas.length ? new Date(Math.max(...fechas)) : null;
  const recientes = mostradas.filter((s) => lecturaReciente(s, ahora)).length;
  const estadoConexion = ejemplo ? "Vista de ejemplo" : cargando ? "Consultando lecturas" : errorLecturas ? "Sin conexión con la API" : recientes === 6 ? "Lecturas recientes" : recientes ? `${recientes} de 6 lecturas recientes` : "Sin lecturas recientes";

  // Valida lo escrito y actualiza la interpretacion de las tarjetas.
  function cambiarLimite(clave, valor) {
    setMensajeConfiguracion("");
    setErrorConfiguracion(false);
    const editados = { ...valoresLimites, [clave]: valor };
    setValoresLimites(editados);
    const incompleto = Object.keys(editados).find((campo) => editados[campo].trim() === "" || !Number.isFinite(Number(editados[campo])));
    if (incompleto) {
      setErrorLimites({ clave: incompleto, mensaje: "Completa el valor para aplicar la configuración. Se conserva la última configuración válida." });
      return;
    }
    const nuevos = { ...limites };
    for (const [campo, contenido] of Object.entries(editados)) {
      nuevos[campo] = Number(contenido);
    }
    if (nuevos.frio >= nuevos.calor) {
      setErrorLimites({ clave, mensaje: "No se aplicó el cambio: el límite de frío debe ser menor que el de calor." });
      return;
    }
    if (nuevos.luzBaja >= nuevos.luzAlta) {
      setErrorLimites({ clave, mensaje: "No se aplicó el cambio: el límite bajo de luz debe ser menor que el alto." });
      return;
    }
    setErrorLimites(null);
    setLimites(nuevos);
  }
  function cambiarEjemplo() {
    setEjemplo(!ejemplo); setPendienteOled(null); setMensajeOled("");
    setMensajeConfiguracion(""); setErrorConfiguracion(false);
  }

  // Solo el limite de calor se envia al ventilador; los demas son visuales.
  async function aplicarConfiguracion() {
    if (bloqueoConfiguracion.current || errorLimites) return;
    if (Object.values(valoresLimites).some((valor) => valor.trim() === "" || !Number.isFinite(Number(valor)))) return;

    bloqueoConfiguracion.current = true;
    setEnviandoConfiguracion(true);
    setMensajeConfiguracion("");
    setErrorConfiguracion(false);
    const calor = Number(valoresLimites.calor);

    try {
      if (ejemplo) {
        setMensajeConfiguracion("Configuración de ejemplo; no se envió a la casa.");
      } else {
        await configurarCalor(calor);
        setMensajeConfiguracion(`Límite enviado: ${calor} °C. Pendiente de confirmación de Arduino.`);
      }
    } catch {
      setErrorConfiguracion(true);
      setMensajeConfiguracion("No se pudo enviar la configuración. Intenta otra vez.");
    } finally {
      bloqueoConfiguracion.current = false;
      setEnviandoConfiguracion(false);
    }
  }
  async function enviarVista() {
    if (bloqueoOled.current || esperandoOled) return;
    bloqueoOled.current = true;
    setEnviandoOled(true); setMensajeOled(""); setPendienteOled(null);
    try {
      if (!ejemplo) await controlarOled(vista);
      setPendienteOled({ vista, reporteAnterior: firmaOled, enviadoEn: Date.now(), confirmada: ejemplo });
    } catch { setMensajeOled("No se pudo enviar la vista. Intenta otra vez."); }
    finally { bloqueoOled.current = false; setEnviandoOled(false); }
  }
  const enviar = (funcion) => (estado) => ejemplo ? Promise.resolve() : funcion(estado);

  return <main id="inicio">
    <a className="saltar" href="#lecturas">Saltar a las lecturas</a>
    <header className="cabecera">
      <a className="marca" href="#inicio" aria-label="XHome, inicio"><span className="marca-icono"><Icono nombre="casa" /></span><span>XHome<span className="marca-sub">TU CASA, DE UN VISTAZO</span></span></a>
      <nav aria-label="Secciones"><a href="#lecturas">Lecturas</a><a href="#controles">Controles</a><a href="#historial">Historial</a></nav>
    </header>
    <div className="bienvenida"><div><p className="sobre-titulo">MONITOREO Y CONTROL</p><h1>Así está tu casa.</h1><p className="sub">La información importante, sin perder de vista los detalles.</p></div><div className="estado-conexion"><span className={`punto ${!errorLecturas && recientes ? "vivo" : ""}`} /><span>{estadoConexion}<small>{ultimaFecha ? `Última lectura: ${ultimaFecha.toLocaleString("es-MX", { hour12: false })}` : "Esperando datos de los sensores"}</small></span></div></div>
    <div className="barra-utilidades"><p>Consulta automática cada 5 segundos</p><button type="button" className="boton-texto" onClick={cambiarEjemplo} disabled={enviandoOled || enviandoConfiguracion}>{ejemplo ? "Volver a datos reales" : "Ver ejemplo de diseño"}</button></div>
    {ejemplo && <p className="aviso" role="status">Vista de ejemplo: datos y controles simulados. Ninguna orden se envía a la casa.</p>}
    {!ejemplo && errorLecturas && <p className="error" role="status">{errorLecturas} Las mediciones anteriores pueden estar desactualizadas.</p>}

    <section id="lecturas" aria-labelledby="titulo-lecturas"><div className="seccion-titulo"><div><p className="sobre-titulo">01 / TU ENTORNO</p><h2 id="titulo-lecturas">Lecturas de la casa</h2></div><span className="etiqueta">6 mediciones</span></div><Tarjetas ultimas={mostradas} limites={limites} ahora={ahora} />
      <details className="ajustes"><summary>Configuración de lecturas</summary><p>Personaliza la temperatura y la iluminación. Al aplicar, el límite de calor también se envía al ventilador. Los campos de esta página se restablecen al recargar.</p><div className="ajustes-grid">
        {[['frio','Frío por debajo de (°C)'],['calor','Calor a partir de (°C)'],['luzBaja','Límite bajo de luz (ADC)'],['luzAlta','Límite alto de luz (ADC)']].map(([clave, texto]) => <label key={clave}>{texto}<input type="number" step={clave === 'frio' || clave === 'calor' ? '0.5' : '1'} min={clave === 'frio' || clave === 'calor' ? '-40' : '0'} value={valoresLimites[clave]} disabled={enviandoConfiguracion} aria-invalid={errorLimites?.clave === clave} aria-describedby={errorLimites?.clave === clave ? "error-limites" : undefined} onChange={(e) => cambiarLimite(clave, e.target.value)} /></label>)}
      </div>{errorLimites && <p className="error" id="error-limites" role="alert">{errorLimites.mensaje}</p>}
      <button type="button" className="boton-principal" onClick={aplicarConfiguracion} disabled={enviandoConfiguracion || Boolean(errorLimites)} aria-busy={enviandoConfiguracion}>Aplicar configuración</button>
      <div className={`oled-respuesta ${errorConfiguracion ? "texto-error" : ""}`} role="status" aria-live="polite" aria-busy={enviandoConfiguracion}>
        {enviandoConfiguracion ? <><span className="indicador-carga" aria-hidden="true" /><span className="solo-lectores">Enviando configuración</span></> : mensajeConfiguracion}
      </div>
      <p>El límite de frío debe ser menor que el de calor, y el límite bajo de luz debe ser menor que el alto.</p></details>
    </section>

    <section id="controles" aria-labelledby="titulo-controles"><div className="seccion-titulo"><div><p className="sobre-titulo">02 / A UN TOQUE</p><h2 id="titulo-controles">Control de tu casa</h2></div></div><p className="descripcion-seccion">{ejemplo ? "Controles de demostración, sin envío de órdenes." : "Controla las luces, la puerta y la alarma. Los interruptores se actualizan al recibir el estado de la casa."}</p>{!ejemplo && errorEstados && <p className="error" role="status">{errorEstados}</p>}
    <div className="controles-grid" key={ejemplo ? "ejemplo" : "real"}>
      <ControlActuador titulo="Luces de abajo" reporte={reporteActuador(2)} ahora={ahora} consultaPendiente={!ejemplo && cargandoEstados} errorConsulta={!ejemplo && Boolean(errorEstados)} ubicacion="Planta baja" icono="luz" enviar={enviar((estado) => controlarLed("abajo", estado))} activo="encender" inactivo="apagar" simulado={ejemplo} />
      <ControlActuador titulo="Luces de arriba" reporte={reporteActuador(1)} ahora={ahora} consultaPendiente={!ejemplo && cargandoEstados} errorConsulta={!ejemplo && Boolean(errorEstados)} ubicacion="Planta alta" icono="luz" enviar={enviar((estado) => controlarLed("arriba", estado))} activo="encender" inactivo="apagar" simulado={ejemplo} />
      <ControlActuador titulo="Puerta principal" reporte={reporteActuador(5)} ahora={ahora} consultaPendiente={!ejemplo && cargandoEstados} errorConsulta={!ejemplo && Boolean(errorEstados)} nota="Último estado de la puerta." ubicacion="Entrada" icono="entrada" enviar={enviar(controlarPuerta)} activo="abrir" inactivo="cerrar" simulado={ejemplo} />
      <ControlActuador titulo="Alarma" reporte={reporteActuador(4)} ahora={ahora} consultaPendiente={!ejemplo && cargandoEstados} errorConsulta={!ejemplo && Boolean(errorEstados)} nota="Desactivar la orden manual no apaga el buzzer mientras exista una alerta de gas." ubicacion="Cocina" icono="alarma" enviar={enviar(controlarBuzzer)} activo="activar" inactivo="desactivar" simulado={ejemplo} />
    </div>
    <article className="oled-panel"><div className="oled-intro"><span className="icono-caja"><Icono nombre="pantalla" /></span><div><h3>Pantalla de la casa</h3><p>Elige la información que quieres mostrar en la OLED.</p></div></div><div className="oled-form"><label htmlFor="vista-oled">Contenido de la pantalla</label><div className="oled-fila"><select id="vista-oled" value={vista} disabled={enviandoOled || esperandoOled} onChange={(e) => setVista(Number(e.target.value))}>{VISTAS.map((nombre, i) => <option value={i + 1} key={nombre}>{nombre}</option>)}</select><button className="boton-principal" type="button" disabled={enviandoOled || esperandoOled} onClick={enviarVista}>Mostrar en pantalla</button></div><p className="control-nota">{ejemplo ? "Vista de ejemplo." : `Última vista reportada: ${nombreVistaReportada ?? "Sin información"}`}</p><div className={`oled-respuesta ${errorOled ? "texto-error" : ""}`} role="status" aria-live="polite" aria-busy={cargandoOled}>{cargandoOled ? <><span className="indicador-carga" aria-hidden="true" /><span className="solo-lectores">Esperando confirmación de la pantalla</span></> : errorOled ? <span>{errorOled}</span> : oledConfirmada ? <><span className="indicador-exito" aria-hidden="true">✓</span><span className="solo-lectores">{ejemplo ? "Cambio simulado" : "Vista confirmada"}</span></> : null}</div></div></article></section>

    <section id="historial" aria-labelledby="titulo-historial"><div className="seccion-titulo"><div><p className="sobre-titulo">03 / CON EL TIEMPO</p><h2 id="titulo-historial">Historial de mediciones</h2></div></div><div className="panel historial-panel"><div className="panel-head"><div><h3>{configuracion.titulo}</h3><p>Últimas {historial.length} lecturas disponibles{ejemplo ? " · Ejemplo" : ""}</p></div><label className="selector-historial">Medición<select value={idSensor} onChange={(e) => { setIdSensor(Number(e.target.value)); setLecturas([]); }}>{SENSORES.map((s) => <option key={s.id} value={s.id}>{s.titulo}</option>)}</select></label></div>
      {!ejemplo && errorHistorial && <p className="error" role="status">{errorHistorial}</p>}
      {historial.length ? <GraficaLinea lecturas={historial} unidad={configuracion.unidad} /> : <div className="sin-datos"><Icono nombre="grafica" /><h3>Aún no hay historial</h3><p>Las lecturas aparecerán aquí cuando se reciban datos.</p></div>}
      <div className="estadisticas">{[['Mínimo', valores.length ? Math.min(...valores) : null], ['Promedio', valores.length ? valores.reduce((a,b) => a+b,0)/valores.length : null], ['Máximo', valores.length ? Math.max(...valores) : null]].map(([nombre, valor]) => <div key={nombre}><span>{nombre}</span><strong>{valor === null ? '—' : valor.toFixed(idSensor <= 2 ? 2 : 0)} <small>{valor === null ? '' : configuracion.unidad}</small></strong></div>)}</div><p className="nota-historial">Resumen calculado sobre las lecturas mostradas en esta gráfica.</p>
    </div></section>
    <footer className="pie-pagina"><span className="pie-marca">XHome</span><p>Monitoreo y control de tu casa · Proyecto IoT</p><a href="#inicio">Volver arriba ↑</a></footer>
  </main>;
}
