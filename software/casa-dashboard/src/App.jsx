import { useEffect, useRef, useState } from "react";
import { getJSON, controlarLed, controlarBuzzer, controlarOled, controlarPuerta} from "./api";
import Tarjetas from "./components/Tarjetas";
import ControlActuador from "./components/ControlActuador";
import GraficaLinea from "./components/GraficaLinea";
import Icono from "./components/Icono";
import { SENSORES, LIMITES_INICIALES, fechaLectura, lecturaReciente } from "./sensores";

const CADA_MS = 5000;
const VISTAS = ["Fecha, hora y bienvenida", "Temperatura", "Presión", "Distancia", "Calidad del aire · MQ-135", "Lluvia"];
export default function App() {
  const [ultimas, setUltimas] = useState([]);
  const [lecturas, setLecturas] = useState([]);
  // Guarda los ultimos estados reportados por los actuadores.
  const [estadosActuadores, setEstadosActuadores] = useState([]);
  const [errorEstados, setErrorEstados] = useState("");
  const [cargandoEstados, setCargandoEstados] = useState(true);
  const [idSensor, setIdSensor] = useState(null);
  const [cargandoHistorial, setCargandoHistorial] = useState(false);
  const panelHistorial = useRef(null);
  const [errorLecturas, setErrorLecturas] = useState("");
  const [errorHistorial, setErrorHistorial] = useState("");
  const [cargando, setCargando] = useState(true);
  const [limites, setLimites] = useState(LIMITES_INICIALES);
  // Conserva lo escrito mientras las tarjetas usan la ultima configuracion valida.
  const [valoresLimites, setValoresLimites] = useState(() => ({
    frio: String(LIMITES_INICIALES.frio), calor: String(LIMITES_INICIALES.calor),
  }));
  const [errorLimites, setErrorLimites] = useState(null);
  const [ahora, setAhora] = useState(() => Date.now());
  const [vista, setVista] = useState(1);
  const [pendienteOled, setPendienteOled] = useState(null);
  const [enviandoOled, setEnviandoOled] = useState(false);
  const [mensajeOled, setMensajeOled] = useState("");
  const bloqueoOled = useRef(false);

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

  // Consulta solo el historial abierto y descarta respuestas del sensor anterior.
  useEffect(() => {
    if (idSensor === null) return;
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
      } finally {
        if (activo) setCargandoHistorial(false);
        consultando = false;
      }
    }
    cargar();
    const timer = setInterval(cargar, CADA_MS);
    return () => { activo = false; clearInterval(timer); };
  }, [idSensor]);

  // Lleva el foco al historial que acaba de abrirse.
  useEffect(() => {
    if (idSensor === null) return;
    panelHistorial.current?.focus({ preventScroll: true });
    panelHistorial.current?.scrollIntoView({ behavior: "auto", block: "nearest" });
  }, [idSensor]);

  function cerrarHistorial() {
    document.getElementById(`historial-boton-${idSensor}`)?.focus();
    setIdSensor(null);
    setLecturas([]);
    setErrorHistorial("");
    setCargandoHistorial(false);
  }

  function verHistorial(id) {
    if (idSensor === id) {
      cerrarHistorial();
      return;
    }
    setLecturas([]);
    setErrorHistorial("");
    setCargandoHistorial(true);
    setIdSensor(id);
  }

  const mostradas = ultimas.filter((s) => SENSORES.some((config) => config.id === s.id_sensor));
  const configuracion = SENSORES.find((s) => s.id === idSensor);
  const reporteActuador = (id) => estadosActuadores.find((e) => e.id_actuador === id);
  const reporteOled = reporteActuador(6);
  const vistaReportada = Number(reporteOled?.estado);
  const firmaOled = reporteOled ? `${reporteOled.estado}|${reporteOled.fecha_hora}` : "";
  const oledConfirmada = pendienteOled !== null && (pendienteOled.confirmada
    || (vistaReportada === pendienteOled.vista && firmaOled !== pendienteOled.reporteAnterior));
  if (pendienteOled !== null && !pendienteOled.confirmada && oledConfirmada) {
    setPendienteOled({ ...pendienteOled, confirmada: true });
  }
  const esperandoOled = pendienteOled !== null && !oledConfirmada && ahora - pendienteOled.enviadoEn < 20000;
  const oledAgotada = pendienteOled !== null && !oledConfirmada && !esperandoOled;
  const cargandoOled = !mensajeOled && (enviandoOled || esperandoOled);
  const errorOled = mensajeOled || (oledAgotada ? "No se recibió la confirmación. Intenta otra vez." : "");
  const nombreVistaReportada = reporteOled && vistaReportada >= 1 && vistaReportada <= VISTAS.length ? VISTAS[vistaReportada - 1] : null;
  const historial = lecturas;
  const valores = historial.map((l) => Number(l.valor)).filter(Number.isFinite);
  const fechas = mostradas.map((l) => fechaLectura(l.fecha_hora)?.getTime()).filter(Number.isFinite);
  const ultimaFecha = fechas.length ? new Date(Math.max(...fechas)) : null;
  const recientes = mostradas.filter((s) => lecturaReciente(s, ahora)).length;
  const estadoConexion = cargando ? "Consultando lecturas" : errorLecturas ? "Sin conexión con la API" : recientes === SENSORES.length ? "Lecturas recientes" : recientes ? `${recientes} de ${SENSORES.length} lecturas recientes` : "Sin lecturas recientes";

  // Valida lo escrito y actualiza la interpretacion de las tarjetas.
  function cambiarLimite(clave, valor) {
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
    setErrorLimites(null);
    setLimites(nuevos);
  }
  async function enviarVista() {
    if (bloqueoOled.current || esperandoOled) return;
    bloqueoOled.current = true;
    setEnviandoOled(true); setMensajeOled(""); setPendienteOled(null);
    try {
      await controlarOled(vista);
      setPendienteOled({ vista, reporteAnterior: firmaOled, enviadoEn: Date.now(), confirmada: false });
    } catch { setMensajeOled("No se pudo enviar la vista. Intenta otra vez."); }
    finally { bloqueoOled.current = false; setEnviandoOled(false); }
  }

  return <main id="inicio">
    <a className="saltar" href="#lecturas">Saltar a las lecturas</a>
    <header className="cabecera">
      <a className="marca" href="#inicio" aria-label="XHome, inicio"><span className="marca-icono"><Icono nombre="casa" /></span><span>XHome<span className="marca-sub">TU CASA, DE UN VISTAZO</span></span></a>
      <nav aria-label="Secciones"><a href="#lecturas">Lecturas</a><a href="#controles">Controles</a></nav>
    </header>
    <div className="bienvenida"><div><p className="sobre-titulo">MONITOREO Y CONTROL</p><h1>Así está tu casa.</h1><p className="sub">La información importante, sin perder de vista los detalles.</p></div><div className="estado-conexion"><span className={`punto ${!errorLecturas && recientes ? "vivo" : ""}`} /><span>{estadoConexion}<small>{ultimaFecha ? `Última lectura: ${ultimaFecha.toLocaleString("es-MX", { hour12: false })}` : "Esperando datos de los sensores"}</small></span></div></div>
    <div className="barra-utilidades"><p>Consulta automática cada 5 segundos</p></div>
    {errorLecturas && <p className="error" role="status">{errorLecturas} Las mediciones anteriores pueden estar desactualizadas.</p>}

    <section id="lecturas" aria-labelledby="titulo-lecturas"><div className="seccion-titulo"><div><p className="sobre-titulo">01 / TU ENTORNO</p><h2 id="titulo-lecturas">Lecturas de la casa</h2></div><span className="etiqueta">{SENSORES.length} mediciones</span></div><Tarjetas ultimas={mostradas} limites={limites} ahora={ahora} idHistorial={idSensor} onVerHistorial={verHistorial} />
      {idSensor !== null && <section id="historial" className="historial-desplegable" aria-labelledby="titulo-historial" tabIndex={-1} ref={panelHistorial}>
        <div className="panel historial-panel">
          <div className="panel-head"><div><h3 id="titulo-historial">Historial de {configuracion.titulo}</h3><p>Últimas {historial.length} lecturas disponibles</p></div><button type="button" className="boton-texto" onClick={cerrarHistorial} aria-label={`Cerrar historial de ${configuracion.titulo}`}>Cerrar historial ×</button></div>
          {errorHistorial && <p className="error" role="status">{errorHistorial}</p>}
          {cargandoHistorial ? <div className="sin-datos" role="status"><span className="indicador-carga" aria-hidden="true" /><p>Cargando historial…</p></div> : historial.length ? <GraficaLinea lecturas={historial} unidad={configuracion.unidad} /> : !errorHistorial && <div className="sin-datos"><Icono nombre="grafica" /><h3>Aún no hay historial</h3><p>Las lecturas aparecerán aquí cuando se reciban datos.</p></div>}
          <div className="estadisticas">{[['Mínimo', valores.length ? Math.min(...valores) : null], ['Promedio', valores.length ? valores.reduce((a,b) => a+b,0)/valores.length : null], ['Máximo', valores.length ? Math.max(...valores) : null]].map(([nombre, valor]) => <div key={nombre}><span>{nombre}</span><strong>{valor === null ? '—' : valor.toFixed(idSensor <= 2 ? 2 : 0)} <small>{valor === null ? '' : configuracion.unidad}</small></strong></div>)}</div><p className="nota-historial">Resumen calculado sobre las lecturas mostradas en esta gráfica.</p>
        </div>
      </section>}

      <details className="ajustes"><summary>Configuración de lecturas</summary><p>Personaliza cómo se muestran la temperatura. Los cambios se restablecen al recargar.</p><div className="ajustes-grid">
        {[['frio','Frío por debajo de (°C)'],['calor','Calor a partir de (°C)']].map(([clave, texto]) => <label key={clave}>{texto}<input type="number" step="0.5" min="-40" value={valoresLimites[clave]} aria-invalid={errorLimites?.clave === clave} aria-describedby={errorLimites?.clave === clave ? "error-limites" : undefined} onChange={(e) => cambiarLimite(clave, e.target.value)} /></label>)}
      </div>{errorLimites && <p className="error" id="error-limites" role="alert">{errorLimites.mensaje}</p>}
      <p>El límite de frío debe ser menor que el de calor.</p></details>
    </section>

    <section id="controles" aria-labelledby="titulo-controles"><div className="seccion-titulo"><div><p className="sobre-titulo">02 / A UN TOQUE</p><h2 id="titulo-controles">Control de tu casa</h2></div></div><p className="descripcion-seccion">Controla las luces, la puerta y la alarma. Los interruptores se actualizan al recibir el estado de la casa.</p>{errorEstados && <p className="error" role="status">{errorEstados}</p>}
    <div className="controles-grid">
      <ControlActuador titulo="Luces de abajo" reporte={reporteActuador(2)} ahora={ahora} consultaPendiente={cargandoEstados} errorConsulta={Boolean(errorEstados)} ubicacion="Planta baja" icono="luz" enviar={(estado) => controlarLed("abajo", estado)} activo="encender" inactivo="apagar" />
      <ControlActuador titulo="Luces de arriba" reporte={reporteActuador(1)} ahora={ahora} consultaPendiente={cargandoEstados} errorConsulta={Boolean(errorEstados)} ubicacion="Planta alta" icono="luz" enviar={(estado) => controlarLed("arriba", estado)} activo="encender" inactivo="apagar" />
      <ControlActuador titulo="Puerta principal" reporte={reporteActuador(5)} ahora={ahora} consultaPendiente={cargandoEstados} errorConsulta={Boolean(errorEstados)} nota="Último estado de la puerta." ubicacion="Entrada" icono="entrada" enviar={controlarPuerta} activo="abrir" inactivo="cerrar" />
      <ControlActuador titulo="Alarma" reporte={reporteActuador(4)} ahora={ahora} consultaPendiente={cargandoEstados} errorConsulta={Boolean(errorEstados)} nota="Desactivar la orden manual no apaga el buzzer mientras exista una alerta de gas." ubicacion="Cocina" icono="alarma" enviar={controlarBuzzer} activo="activar" inactivo="desactivar" />
    </div>
    <article className="oled-panel"><div className="oled-intro"><span className="icono-caja"><Icono nombre="pantalla" /></span><div><h3>Pantalla de la casa</h3><p>Elige la información que quieres mostrar en la OLED.</p></div></div><div className="oled-form"><label htmlFor="vista-oled">Contenido de la pantalla</label><div className="oled-fila"><select id="vista-oled" value={vista} disabled={enviandoOled || esperandoOled} onChange={(e) => setVista(Number(e.target.value))}>{VISTAS.map((nombre, i) => <option value={i + 1} key={nombre}>{nombre}</option>)}</select><button className="boton-principal" type="button" disabled={enviandoOled || esperandoOled} onClick={enviarVista}>Mostrar en pantalla</button></div><p className="control-nota">{`Última vista reportada: ${nombreVistaReportada ?? "Sin información"}`}</p><div className={`oled-respuesta ${errorOled ? "texto-error" : ""}`} role="status" aria-live="polite" aria-busy={cargandoOled}>{cargandoOled ? <><span className="indicador-carga" aria-hidden="true" /><span className="solo-lectores">Esperando confirmación de la pantalla</span></> : errorOled ? <span>{errorOled}</span> : oledConfirmada ? <><span className="indicador-exito" aria-hidden="true">✓</span><span className="solo-lectores">Vista confirmada</span></> : null}</div></div></article></section>

    <footer className="pie-pagina"><span className="pie-marca">XHome</span><p>Monitoreo y control de tu casa · Proyecto IoT</p><a href="#inicio">Volver arriba ↑</a></footer>
  </main>;
}
