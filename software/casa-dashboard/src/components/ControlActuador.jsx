import { useRef, useState } from "react";
import Icono from "./Icono";
import { fechaLectura } from "../sensores";

// En modo real, la posicion del interruptor depende del reporte de la base.
export default function ControlActuador({
  titulo, ubicacion, icono, enviar, activo, inactivo, simulado = false,
  reporte, ahora, consultaPendiente = false, errorConsulta = false, nota,
}) {
  const [ordenSimulada, setOrdenSimulada] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [pendiente, setPendiente] = useState(null);
  const [error, setError] = useState("");
  const bloqueo = useRef(false);
  const numero = reporte?.estado == null ? null : Number(reporte.estado);
  const estado = simulado ? ordenSimulada : numero === 0 || numero === 1 ? numero : null;
  const firmaReporte = reporte ? `${reporte.estado}|${reporte.fecha_hora}` : "";
  const reporteCoincidente = pendiente !== null && estado === pendiente.valor && firmaReporte !== pendiente.reporteAnterior;
  const confirmado = pendiente !== null && (pendiente.confirmada || reporteCoincidente);

  // Una orden confirmada queda terminada aunque despues cambie el actuador.
  if (pendiente !== null && !pendiente.confirmada && reporteCoincidente) {
    setPendiente({ ...pendiente, confirmada: true });
  }
  // Un nuevo reporte puede indicar que la alarma sigue activa tras pedir apagarla.
  const alarmaSigueEncendida = !simulado && icono === "alarma" && pendiente !== null
    && pendiente.valor === 0 && !confirmado && estado === 1
    && (pendiente.reportadaEncendida || firmaReporte !== pendiente.reporteAnterior);
  if (alarmaSigueEncendida && !pendiente.reportadaEncendida) {
    setPendiente({ ...pendiente, reportadaEncendida: true });
  }
  const terminada = confirmado || alarmaSigueEncendida || Boolean(pendiente?.reportadaEncendida);
  const esperando = !simulado && pendiente !== null && !terminada && ahora - pendiente.enviadoEn < 20000;
  const agotado = !simulado && pendiente !== null && !terminada && !esperando;
  const siguiente = estado === 1 ? 0 : 1;
  const deshabilitado = enviando || esperando || consultaPendiente || errorConsulta;
  const notaId = `nota-${icono}-${ubicacion.replaceAll(" ", "-")}`;
  const fecha = fechaLectura(reporte?.fecha_hora);
  const encendido = icono === "entrada" ? "Abierta" : icono === "alarma" ? "Activada" : "Encendidas";
  const apagado = icono === "entrada" ? "Cerrada" : icono === "alarma" ? "Desactivada" : "Apagadas";

  async function cambiar() {
    if (bloqueo.current || deshabilitado) return;
    bloqueo.current = true;
    setEnviando(true);
    setError("");
    setPendiente(null);
    try {
      await enviar(siguiente);
      if (simulado) {
        setOrdenSimulada(siguiente);
      } else {
        // La respuesta HTTP solo confirma el envio; esperamos un nuevo reporte.
        setPendiente({ valor: siguiente, enviadoEn: Date.now(), reporteAnterior: firmaReporte });
      }
    } catch {
      setError("No se pudo enviar la orden. Intenta otra vez.");
    } finally {
      bloqueo.current = false;
      setEnviando(false);
    }
  }

  const cargando = !error && !errorConsulta && (enviando || esperando || consultaPendiente);
  const exito = confirmado || (simulado && estado !== null);
  let respuesta = "";
  if (agotado) respuesta = "No se recibió la confirmación. Intenta otra vez.";
  if (alarmaSigueEncendida) respuesta = "La alarma sigue encendida. Si hay alerta de gas, permanece activa aunque desactives la orden manual.";
  if (errorConsulta) respuesta = "No se pudo actualizar el estado.";
  if (error) respuesta = error;

  return <article className="control-tarjeta">
    <div className="control-superior"><span className="icono-caja"><Icono nombre={icono} /></span><span className="zona">{ubicacion}</span></div>
    <h3>{titulo}</h3>
    <div className="control-accion">
      <div>
        <p className="control-estado">{estado === null ? "Sin información" : estado ? encendido : apagado}</p>
        <p className="control-ayuda">{cargando ? " " : `Pulsa para ${siguiente ? activo : inactivo}`}</p>
      </div>
      <button type="button" className={`interruptor ${estado === 1 ? "seleccionado" : ""} ${estado === null ? "desconocido" : ""}`} onClick={cambiar} disabled={deshabilitado} aria-pressed={estado === null ? "mixed" : estado === 1} aria-label={`${titulo}: enviar orden de ${siguiente ? activo : inactivo}`} aria-describedby={notaId}><span /></button>
    </div>
    <div className={`respuesta-control ${error || errorConsulta || agotado ? "texto-error" : ""}`} role="status" aria-live="polite" aria-busy={cargando}>
      {cargando ? <><span className="indicador-carga" aria-hidden="true" /><span className="solo-lectores">Esperando confirmación</span></> : respuesta ? <span>{respuesta}</span> : exito ? <><span className="indicador-exito" aria-hidden="true">✓</span><span className="solo-lectores">{simulado ? "Cambio simulado" : "Estado confirmado"}</span></> : null}
    </div>
    <p className="control-nota" id={notaId}>{simulado ? "Control de ejemplo." : nota ?? "Último estado registrado."}</p>
    {!simulado && <p className="control-fecha">{fecha ? `Reporte: ${fecha.toLocaleString("es-MX", { hour12: false })}` : "Todavía no se ha recibido un estado."}</p>}
  </article>;
}
