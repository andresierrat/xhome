import { hora } from "../api";

// Muestra una tarjeta por sensor con su valor, unidad y hora.
export default function Tarjetas({ ultimas }) {
  return (
    <div className="tarjetas">
      {ultimas.map((sensor) => (
        <div className="tarjeta" key={sensor.id_sensor}>
          <span className="nombre">{sensor.nombre}</span>
          <span className="valor">
            {Number(sensor.valor).toFixed(1)} {sensor.unidad}
          </span>
          <span className="hora">{hora(sensor.fecha_hora)}</span>
        </div>
      ))}
    </div>
  );
}