import { useEffect, useState } from "react";
import { getJSON } from "./api";
import Tarjetas from "./components/Tarjetas";
import GraficaLinea from "./components/GraficaLinea";
import GraficaBarras from "./components/GraficaBarras";

const CADA_MS = 5000;

export default function App() {
  const [ultimas, setUltimas] = useState([]);
  const [lecturas, setLecturas] = useState([]);
  const [idSensor, setIdSensor] = useState(1);
  const [error, setError] = useState(null);
  const [resumen, setResumen] = useState([]);

  useEffect(() => {
    let activo = true;

    async function cargar() {
      try {
        const [nuevasUltimas, nuevoHistorial, nuevoResumen] = await Promise.all([
          getJSON("/lecturas/ultimas"),
          getJSON(`/lecturas?sensor=${idSensor}&limite=96`),
          getJSON("/resumen?tipo=temperatura"),
        ]);

        if (activo) {
          setUltimas(nuevasUltimas);
          setLecturas(nuevoHistorial);
          setResumen(nuevoResumen);
          setError(null);
        }
      } catch (e) {
        if (activo) setError(e.message);
      }
    }

    // Consulta al abrir, al cambiar de sensor y cada 5 segundos.
    cargar();
    const timer = setInterval(cargar, CADA_MS);

    return () => {
      // Detiene el intervalo y descarta respuestas del sensor anterior.
      activo = false;
      clearInterval(timer);
    };
  }, [idSensor]);

  const sensor = ultimas.find((s) => s.id_sensor === idSensor);

  function cambiarSensor(evento) {
    setIdSensor(Number(evento.target.value));
    setLecturas([]);
  }

  return (
    <main>
      <header>
        <h1>Casa IoT</h1>
        <p className="sub">Lecturas actualizadas cada 5 segundos</p>
      </header>

      {error && <p className="error">No pude leer la API: {error}</p>}

      <Tarjetas ultimas={ultimas} />

      <section className="panel">
        <div className="panel-head">
          <h2>Historial</h2>
          <select
            aria-label="Sensor del historial"
            value={idSensor}
            onChange={cambiarSensor}
          >
            {ultimas.map((s) => (
              <option key={s.id_sensor} value={s.id_sensor}>
                {s.nombre}
              </option>
            ))}
          </select>
        </div>

        <GraficaLinea lecturas={lecturas} unidad={sensor?.unidad ?? ""} />
      </section>

      <section className="panel">
        <h2>Temperatura por cuarto: mínimo, promedio y máximo</h2>
        <GraficaBarras resumen={resumen} />
      </section>
    </main>
  );
}