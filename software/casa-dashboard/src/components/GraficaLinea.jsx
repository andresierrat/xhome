import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fechaLectura } from "../sensores";
export default function GraficaLinea({ lecturas, unidad }) {
  const datos = lecturas.map((lectura) => ({
    hora: fechaLectura(lectura.fecha_hora)?.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit", hour12: false }) ?? "—",
    fecha: fechaLectura(lectura.fecha_hora)?.toLocaleString("es-MX", { hour12: false }) ?? "Sin fecha", valor: Number(lectura.valor),
  }));
  return <div role="img" aria-label={`Historial de ${datos.length} lecturas en ${unidad}. El mínimo, promedio y máximo se muestran debajo.`}>
    <ResponsiveContainer width="100%" height={280}><LineChart data={datos} margin={{ top: 12, right: 12, left: 0, bottom: 4 }}>
      <CartesianGrid stroke="#2c3d54" strokeDasharray="3 5" vertical={false} />
      <XAxis dataKey="hora" stroke="#adbbcf" minTickGap={35} tickLine={false} axisLine={false} tick={{ fontSize: 12 }} />
      <YAxis stroke="#adbbcf" width={55} domain={["auto", "auto"]} tickLine={false} axisLine={false} tick={{ fontSize: 12 }} />
      <Tooltip wrapperStyle={{ maxWidth: "calc(100vw - 80px)" }} contentStyle={{ background: "#18283e", border: "1px solid #4c617d", borderRadius: 10, color: "#edf2fb", fontSize: 13, maxWidth: 220, whiteSpace: "normal", overflowWrap: "anywhere" }} labelFormatter={(_, filas) => filas?.[0]?.payload?.fecha ?? "Lectura"} formatter={(valor) => [`${Number(valor).toFixed(unidad === "°C" || unidad === "hPa" ? 2 : 0)} ${unidad}`, "Medición"]} />
      <Line name="Medición" type="linear" dataKey="valor" stroke="#a4c8ff" strokeWidth={2.5} dot={datos.length === 1 ? { r: 4 } : false} activeDot={{ r: 5 }} isAnimationActive={false} />
    </LineChart></ResponsiveContainer>
  </div>;
}
