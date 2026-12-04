import Icono from "./Icono";
import { SENSORES, interpretar, lecturaReciente, fechaLectura } from "../sensores";
// Mantiene las tarjetas de los sensores aunque todavia no haya lecturas.
export default function Tarjetas({ ultimas, limites, ahora, idHistorial, onVerHistorial }) {
  return <div className="tarjetas">{SENSORES.map((config) => {
    const sensor = ultimas.find((s) => s.id_sensor === config.id);
    const valor = sensor?.valor == null ? NaN : Number(sensor.valor);
    const disponible = Number.isFinite(valor);
    const reciente = disponible && lecturaReciente(sensor, ahora);
    const estado = !disponible ? { texto: "Sin lecturas", tono: "neutro" } : !reciente ? { texto: "Datos sin actualizar", tono: "neutro" } : interpretar(config.id, valor, limites);
    const fecha = fechaLectura(sensor?.fecha_hora);
    const detalle = config.id === 4 ? "Interpretación según los límites configurados." : config.id === 3 ? "Presencia en la entrada." : config.id === 6 ? "Condiciones de lluvia en el techo." : config.id === 2 ? "Presión atmosférica local." : "Interpretación según los límites configurados.";
    return <article className={`tarjeta tono-${estado.tono} ${idHistorial === config.id ? "historial-activo" : ""}`} key={config.id}>
      <div className="tarjeta-cabecera"><span className="icono-caja"><Icono nombre={config.icono} /></span><span className="zona">{config.lugar}</span></div>
      <h3>{config.titulo}</h3>
      <p className="interpretacion">{estado.tono === "rojo" && <span aria-hidden="true">⚠ </span>}{estado.texto}</p>
      <p className="medicion">{disponible ? config.id === 6 ? `Estado: ${valor}` : `${valor.toFixed(config.id <= 2 ? 2 : 0)} ${config.unidad}` : "Esperando una medición"}<span> · {config.modelo}</span></p>
      <p className="explicacion">{detalle}</p>
      <footer className="tarjeta-pie"><span className={`punto ${reciente ? "vivo" : ""}`} />{fecha ? `Lectura ${fecha.toLocaleTimeString("es-MX", { hour12: false })}` : "Sin datos recibidos"}</footer>
      <button type="button" id={`historial-boton-${config.id}`} className="boton-historial" onClick={() => onVerHistorial(config.id)} aria-expanded={idHistorial === config.id} aria-controls={idHistorial === config.id ? "historial" : undefined} aria-label={`${idHistorial === config.id ? "Ocultar" : "Ver"} historial de ${config.titulo}`}><Icono nombre="grafica" />{idHistorial === config.id ? "Ocultar historial" : "Ver historial"}</button>
    </article>;
  })}</div>;
}
