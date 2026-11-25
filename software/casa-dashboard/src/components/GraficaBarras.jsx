import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export default function GraficaBarras({ resumen }) {
  // Convertimos los valores de la API a números para graficarlos.
  const datos = resumen.map((fila) => ({
    cuarto: fila.cuarto,
    minimo: Number(fila.minimo),
    promedio: Number(fila.promedio),
    maximo: Number(fila.maximo),
  }));

  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={datos}>
        <CartesianGrid stroke="#2c3e5d" strokeDasharray="3 3" />
        <XAxis dataKey="cuarto" stroke="#94a3b8" />
        <YAxis stroke="#94a3b8" unit=" °C" width={70} />
        <Tooltip contentStyle={{ background: "#16213b" }} />
        <Legend />
        <Bar dataKey="minimo" name="Mínimo" fill="#34d399" />
        <Bar dataKey="promedio" name="Promedio" fill="#60a5fa" />
        <Bar dataKey="maximo" name="Máximo" fill="#f87171" />
      </BarChart>
    </ResponsiveContainer>
  );
}