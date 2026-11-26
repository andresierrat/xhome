import { useEffect, useState } from "react";
import { getJSON, controlarLed, controlarBuzzer, controlarOled, controlarPuerta} from "./api";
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

  // Envía la orden de las luces y muestra cualquier error.
  async function enviarOrdenLed(piso, estado) {
    try {
      await controlarLed(piso, estado);
      setError(null);
    } catch (e) {
      setError(e.message);
    }
  }

  // Envía la orden de la alarma y muestra cualquier error.
  async function enviarOrdenBuzzer(estado) {
    try {
      await controlarBuzzer(estado);
      setError(null);
    } catch (e) {
      setError(e.message);
    }
  }

  // Envía la selección de vista de la pantalla OLED y muestra cualquier error.
  async function enviarOrdenOled(estado) {
    try {
      await controlarOled(estado);
      setError(null);
    } catch (e) {
      setError(e.message);
    }
  }

  // Envia la orden de la puerta y muestra cualquier error.
  async function enviarOrdenPuerta(estado) {
    try {
      await controlarPuerta(estado);
      setError(null);
    } catch (e) {
      setError(e.message);
    }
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
        <h2>Control de luces</h2>

        <h3>Piso de abajo</h3>
        <button onClick={() => enviarOrdenLed("abajo", 1)}>
          Encender
        </button>
        <button onClick={() => enviarOrdenLed("abajo", 0)}>
          Apagar
        </button>

        <h3>Piso de arriba</h3>
        <button onClick={() => enviarOrdenLed("arriba", 1)}>
          Encender
        </button>
        <button onClick={() => enviarOrdenLed("arriba", 0)}>
          Apagar
        </button>
      </section>

      <section className="panel">
        <h2>Alarma</h2>

        <button onClick={() => enviarOrdenBuzzer(1)}>
          Activar
        </button>
        <button onClick={() => enviarOrdenBuzzer(0)}>
          Desactivar
        </button>
      </section>

      <section className="panel">
        <h2>Pantalla OLED</h2>

        <button onClick={() => enviarOrdenOled(1)}>
          Hora y bienvenida
        </button>
        <button onClick={() => enviarOrdenOled(2)}>
          Temperatura
        </button>
        <button onClick={() => enviarOrdenOled(3)}>
          Presión
        </button>
        <button onClick={() => enviarOrdenOled(4)}>
          Distancia
        </button>
        <button onClick={() => enviarOrdenOled(5)}>
          MQ-135
        </button>
        <button onClick={() => enviarOrdenOled(6)}>
          Luz
        </button>
        <button onClick={() => enviarOrdenOled(7)}>
          Lluvia
        </button>
      </section>

      <section className="panel">
        <h2>Puerta</h2>

        <button onClick={() => enviarOrdenPuerta(1)}>
          Abrir
        </button>
        <button onClick={() => enviarOrdenPuerta(0)}>
          Cerrar
        </button>
      </section>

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