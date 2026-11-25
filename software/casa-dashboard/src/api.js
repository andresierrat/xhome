// Dirección del servidor FastAPI.
export const API_URL = "http://127.0.0.1:8000";

// Hace una petición GET y devuelve los datos como objetos de JavaScript.
export async function getJSON(ruta) {
  const respuesta = await fetch(API_URL + ruta);

  // Si la API devuelve un error, lo comunicamos.
  if (!respuesta.ok) {
    throw new Error(`La API respondió ${respuesta.status} en ${ruta}`);
  }

  return respuesta.json();
}

// Extrae la hora y los minutos de una fecha para las gráficas.
export function hora(fechaHora) {
  return fechaHora.slice(11, 16);
}