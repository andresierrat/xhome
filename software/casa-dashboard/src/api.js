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

// Envía una orden para controlar las luces de un piso.
export async function controlarLed(piso, estado) {
  const respuesta = await fetch(API_URL + `/actuadores/led/${piso}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ estado }),
  });

  if (!respuesta.ok) {
    throw new Error("No se pudo enviar la orden a las luces");
  }

  return respuesta.json();
}

// Envía una orden para activar o desactivar la alarma.
export async function controlarBuzzer(estado) {
  const respuesta = await fetch(API_URL + "/actuadores/buzzer", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ estado }),
  });

  if (!respuesta.ok) {
    throw new Error("No se pudo enviar la orden a la alarma");
  }

  return respuesta.json();
}

// Envía la selección de vista para la pantalla OLED.
export async function controlarOled(estado) {
  const respuesta = await fetch(API_URL + "/actuadores/oled", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ estado }),
  });

  if (!respuesta.ok) {
    throw new Error("No se pudo enviar la orden a la pantalla OLED");
  }

  return respuesta.json();
}

// Envia una orden para abrir o cerrar la puerta.
export async function controlarPuerta(estado) {
  const respuesta = await fetch(API_URL + "/actuadores/puerta", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ estado }),
  });

  if (!respuesta.ok) {
    throw new Error("No se pudo enviar la orden a la puerta");
  }

  return respuesta.json();
}

// Envia a la API el limite de calor para el ventilador.
export async function configurarCalor(temperatura) {
  const respuesta = await fetch(API_URL + "/configuracion/temperatura_calor", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ temperatura }),
  });

  if (!respuesta.ok) {
    throw new Error("No se pudo enviar el límite de calor");
  }

  return respuesta.json();
}
