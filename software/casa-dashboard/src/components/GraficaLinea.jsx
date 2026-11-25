import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { hora } from "../api";

export default function GraficaLinea({ lecturas, unidad }) {
  // Cada lectura se convierte en un punto de la gráfica.
  const datos = lecturas.map((lectura) => ({
    hora: hora(lectura.fecha_hora),
    valor: Number(lectura.valor),
  }));

  return (
    <ResponsiveContainer width="100%" height={300}>
      <LineChart data={datos}>
        <CartesianGrid stroke="#2c3e5d" strokeDasharray="3 3" />
        <XAxis dataKey="hora" stroke="#94a3b8" minTickGap={30} />
        <YAxis
          stroke="#94a3b8"
          unit={` ${unidad}`}
          width={70}
          domain={["auto", "auto"]}
        />
        <Tooltip contentStyle={{ background: "#16213b" }} />
        <Line
          type="monotone"
          dataKey="valor"
          stroke="#60a5fa"
          strokeWidth={2}
          dot={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}