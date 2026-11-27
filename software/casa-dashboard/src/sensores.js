// Catalogo local: conserva los IDs y unidades que ya usa la base de datos.
export const SENSORES = [
  { id: 1, titulo: "Temperatura", lugar: "Cocina", modelo: "BMP280", unidad: "°C", icono: "temperatura" },
  { id: 2, titulo: "Presión", lugar: "Techo", modelo: "BMP280", unidad: "hPa", icono: "presion" },
  { id: 3, titulo: "Entrada", lugar: "Puerta principal", modelo: "VL53L0X", unidad: "mm", icono: "entrada" },
  { id: 4, titulo: "Calidad del aire", lugar: "Cocina", modelo: "MQ-135", unidad: "ADC", icono: "aire" },
  { id: 5, titulo: "Iluminación", lugar: "Exterior", modelo: "LDR", unidad: "ADC", icono: "luz" },
  { id: 6, titulo: "Lluvia", lugar: "Techo", modelo: "HW-028", unidad: "0/1", icono: "lluvia" },
];
// Referencias de demostracion: ajustar al probar la maqueta.
export const LIMITES_INICIALES = { frio: 18, calor: 28, presencia: 200, gas: 600, luzBaja: 300, luzAlta: 700, luzCrece: true, lluviaActiva: 0 };
export function fechaLectura(fecha) {
  if (!fecha) return null;
  const valor = new Date(fecha.replace(" ", "T"));
  return Number.isNaN(valor.getTime()) ? null : valor;
}
export function lecturaReciente(lectura, ahora) {
  const fecha = fechaLectura(lectura?.fecha_hora);
  return fecha !== null && ahora - fecha.getTime() <= 60000;
}
// Traduce mediciones a mensajes; no identifica gases ni diagnostica seguridad.
export function interpretar(id, valor, limites) {
  switch (id) {
    case 1:
      if (valor < limites.frio) return { texto: "Hace frío", tono: "azul" };
      if (valor >= limites.calor) return { texto: "Hace calor", tono: "ambar" };
      return { texto: "Templado", tono: "verde" };
    case 2: return { texto: `${valor.toFixed(1)} hPa`, tono: "azul" };
    case 3: return valor <= limites.presencia ? { texto: "Presencia detectada", tono: "ambar" } : { texto: "Sin presencia cercana", tono: "verde" };
    case 4: return valor >= limites.gas ? { texto: "Nivel elevado", tono: "rojo" } : { texto: "Nivel normal", tono: "verde" };
    case 5:
      if (limites.luzCrece) {
        if (valor < limites.luzBaja) return { texto: "Está oscuro", tono: "azul" };
        if (valor >= limites.luzAlta) return { texto: "Mucha luz", tono: "ambar" };
      } else {
        if (valor >= limites.luzAlta) return { texto: "Está oscuro", tono: "azul" };
        if (valor < limites.luzBaja) return { texto: "Mucha luz", tono: "ambar" };
      }
      return { texto: "Luz tenue", tono: "azul" };
    case 6:
      if (valor !== 0 && valor !== 1) return { texto: "Lectura no válida", tono: "neutro" };
      return valor === limites.lluviaActiva ? { texto: "Está lloviendo", tono: "azul" } : { texto: "Sin lluvia", tono: "verde" };
    default: return { texto: "Sin información", tono: "neutro" };
  }
}
