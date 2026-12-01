"use client";

import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  Legend,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  LabelList,
  ComposedChart,
  Line,
  Area,
} from "recharts";

const COLORES_ESTADOS: Record<string, string> = {
  Vigente: "#10b981",
  Renovada: "#3b82f6",
  Pendiente: "#f59e0b",
  Vencida: "#ef4444",
  Anulada: "#64748b",
};

const COLORES_COMPANIAS = [
  "#059669",
  "#0ea5e9",
  "#8b5cf6",
  "#f59e0b",
  "#ec4899",
  "#6366f1",
  "#14b8a6",
  "#94a3b8",
];

const COLORES_RAMAS = [
  "#2563eb",
  "#7c3aed",
  "#0891b2",
  "#059669",
  "#d97706",
  "#e11d48",
  "#4f46e5",
  "#64748b",
];

const COLORES_PAGOS: Record<string, string> = {
  automatico: "#10b981",
  manual: "#f59e0b",
  sin_dato: "#94a3b8",
};

const RADIAN = Math.PI / 180;
const renderPorcentaje = ({ cx, cy, midAngle, innerRadius, outerRadius, percent }: any) => {
  if (!percent || percent * 100 < 5) return null;
  const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
  const x = cx + radius * Math.cos(-midAngle * RADIAN);
  const y = cy + radius * Math.sin(-midAngle * RADIAN);

  return (
    <text
      x={x}
      y={y}
      fill="white"
      textAnchor="middle"
      dominantBaseline="central"
      className="font-bold text-[11px] drop-shadow-sm"
    >
      {`${(percent * 100).toFixed(0)}%`}
    </text>
  );
};

function CustomTooltip({ active, payload, label, sufijo = "pólizas" }: any) {
  if (!active || !payload || !payload.length) return null;

  return (
    <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 shadow-xl rounded-xl px-3.5 py-2.5 text-xs">
      {label && <p className="font-bold text-gray-900 dark:text-white mb-1.5">{label}</p>}
      <div className="space-y-1">
        {payload.map((entry: any, idx: number) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-gray-600 dark:text-gray-300 font-medium">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: entry.color || entry.payload?.fill || "#10b981" }}
              />
              {entry.name}:
            </span>
            <span className="font-bold text-gray-900 dark:text-white">
              {entry.value} {sufijo}
              {entry.payload?.porcentaje !== undefined ? ` (${entry.payload.porcentaje}%)` : ""}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

const agruparTop = (items: any[], limite = 7) => {
  if (!Array.isArray(items) || items.length <= limite) return items || [];
  const top = items.slice(0, limite);
  const resto = items.slice(limite);
  const sumaResto = resto.reduce((acc, r) => acc + r.value, 0);
  const pctResto = Number(resto.reduce((acc, r) => acc + (r.porcentaje || 0), 0).toFixed(1));
  return [...top, { name: `Otras (${resto.length})`, value: sumaResto, porcentaje: pctResto }];
};

export interface VisibilidadGraficos {
  evolucion: boolean;
  radar: boolean;
  salud: boolean;
  companias: boolean;
  ramas: boolean;
  pagos: boolean;
}

interface GraficosGridProps {
  data: any;
  visibilidad: VisibilidadGraficos;
}

export default function GraficosGrid({ data, visibilidad }: GraficosGridProps) {
  const hayAlgunoVisible = Object.values(visibilidad).some(Boolean);

  if (!hayAlgunoVisible) {
    return (
      <div className="bg-white dark:bg-gray-800 p-12 text-center rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm text-gray-400 dark:text-gray-500 font-medium">
        No seleccionaste ningún gráfico. Activá las opciones de visualización arriba para armar tu tablero.
      </div>
    );
  }

  const topCompanias = agruparTop(data?.porCompania || [], 7);
  const topRamas = agruparTop(data?.porTipo || [], 7);
  const vencResumen = data?.kpis?.vencimientosResumen || { en30Dias: 0, en60Dias: 0, en90Dias: 0 };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* 1. EVOLUCIÓN MENSUAL 12M (Ancho completo) */}
      {visibilidad.evolucion && (
        <div className="lg:col-span-2 bg-white dark:bg-gray-800 p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm flex flex-col h-[380px] transition-colors">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base md:text-lg font-bold text-gray-900 dark:text-white">
                Evolución Mensual de Cartera (Últimos 12 Meses)
              </h3>
              <p className="text-xs md:text-sm text-gray-500 dark:text-gray-400">
                Comparativa entre inicios de vigencia (altas/renovaciones) y vencimientos mes a mes.
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-semibold">
              <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" /> Altas / Inicios
              </span>
              <span className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Vencimientos
              </span>
            </div>
          </div>

          <div className="flex-1 w-full min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={data?.evolucionMensual || []}
                margin={{ top: 10, right: 16, left: -12, bottom: 5 }}
              >
                <defs>
                  <linearGradient id="gradAltas" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#94a3b8" strokeOpacity={0.18} />
                <XAxis
                  dataKey="mes"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#64748b", fontSize: 12, fontWeight: 500 }}
                />
                <YAxis
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#64748b", fontSize: 12 }}
                />
                <Tooltip content={<CustomTooltip />} />
                <Area
                  type="monotone"
                  dataKey="altas"
                  name="Altas / Inicios"
                  fill="url(#gradAltas)"
                  stroke="#10b981"
                  strokeWidth={2.5}
                />
                <Line
                  type="monotone"
                  dataKey="vencimientos"
                  name="Vencimientos"
                  stroke="#f59e0b"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: "#f59e0b" }}
                  activeDot={{ r: 5 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* 2. RADAR DE PRÓXIMOS VENCIMIENTOS */}
      {visibilidad.radar && (
        <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm flex flex-col h-[390px] transition-colors">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <h3 className="text-base md:text-lg font-bold text-gray-900 dark:text-white">
                Radar de Renovaciones (6 Meses)
              </h3>
              <p className="text-xs md:text-sm text-gray-500 dark:text-gray-400">
                Pólizas vigentes próximas a vencer por mes.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 mb-4">
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-900/40 rounded-xl px-3 py-2">
              <span className="block text-[10px] font-bold uppercase text-red-600 dark:text-red-400">0 - 30 días</span>
              <span className="text-lg font-black text-red-700 dark:text-red-300">{vencResumen.en30Dias}</span>
            </div>
            <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-100 dark:border-amber-900/40 rounded-xl px-3 py-2">
              <span className="block text-[10px] font-bold uppercase text-amber-600 dark:text-amber-400">31 - 60 días</span>
              <span className="text-lg font-black text-amber-700 dark:text-amber-300">{vencResumen.en60Dias}</span>
            </div>
            <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-900/40 rounded-xl px-3 py-2">
              <span className="block text-[10px] font-bold uppercase text-blue-600 dark:text-blue-400">61 - 90 días</span>
              <span className="text-lg font-black text-blue-700 dark:text-blue-300">{vencResumen.en90Dias}</span>
            </div>
          </div>

          <div className="flex-1 w-full min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data?.proximosVencimientos || []}
                margin={{ top: 18, right: 12, left: -16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#94a3b8" strokeOpacity={0.18} />
                <XAxis
                  dataKey="mes"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#64748b", fontSize: 12, fontWeight: 500 }}
                />
                <YAxis
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#64748b", fontSize: 12 }}
                />
                <Tooltip content={<CustomTooltip sufijo="a renovar" />} cursor={{ fill: "rgba(148,163,184,0.1)" }} />
                <Bar dataKey="cantidad" name="Vencimientos" fill="#0ea5e9" radius={[8, 8, 0, 0]} maxBarSize={42}>
                  <LabelList dataKey="cantidad" position="top" fill="#64748b" fontSize={12} fontWeight="bold" />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* 3. SALUD DE LA CARTERA */}
      {visibilidad.salud && (
        <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm flex flex-col h-[390px] transition-colors">
          <h3 className="text-base md:text-lg font-bold text-gray-900 dark:text-white mb-1">
            Salud de la Cartera
          </h3>
          <p className="text-xs md:text-sm text-gray-500 dark:text-gray-400 mb-3">
            Composición por estado de pólizas en el período seleccionado.
          </p>
          <div className="flex-1 w-full min-h-0">
            {!data?.porEstado?.length ? (
              <div className="h-full flex items-center justify-center text-sm text-gray-400">
                Sin datos en este período
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.porEstado}
                    cx="50%"
                    cy="44%"
                    innerRadius={58}
                    outerRadius={98}
                    paddingAngle={4}
                    dataKey="value"
                    labelLine={false}
                    label={renderPorcentaje}
                  >
                    {data.porEstado.map((entry: any, index: number) => (
                      <Cell
                        key={`estado-${index}`}
                        fill={COLORES_ESTADOS[entry.name] || "#94a3b8"}
                      />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                  <Legend verticalAlign="bottom" height={36} iconType="circle" />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      )}

      {/* 4. DISTRIBUCIÓN POR COMPAÑÍA (Barras horizontales ordenadas) */}
      {visibilidad.companias && (
        <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm flex flex-col h-[400px] transition-colors">
          <h3 className="text-base md:text-lg font-bold text-gray-900 dark:text-white mb-1">
            Top Compañías Aseguradoras
          </h3>
          <p className="text-xs md:text-sm text-gray-500 dark:text-gray-400 mb-4">
            Volumen de pólizas radicadas por aseguradora en el período.
          </p>
          <div className="flex-1 w-full min-h-0">
            {topCompanias.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-gray-400">
                Sin datos en este período
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={topCompanias}
                  layout="vertical"
                  margin={{ top: 4, right: 42, left: 8, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#94a3b8" strokeOpacity={0.18} />
                  <XAxis type="number" hide />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={125}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#64748b", fontSize: 12, fontWeight: 600 }}
                  />
                  <Tooltip content={<CustomTooltip />} cursor={{ fill: "rgba(148,163,184,0.1)" }} />
                  <Bar dataKey="value" name="Pólizas" radius={[0, 8, 8, 0]} barSize={22}>
                    {topCompanias.map((_: any, index: number) => (
                      <Cell
                        key={`cia-${index}`}
                        fill={COLORES_COMPANIAS[index % COLORES_COMPANIAS.length]}
                      />
                    ))}
                    <LabelList
                      dataKey="value"
                      position="right"
                      fill="#64748b"
                      fontSize={12}
                      fontWeight="bold"
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      )}

      {/* 5. RAMAS DE SEGURO (Barras horizontales ordenadas) */}
      {visibilidad.ramas && (
        <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm flex flex-col h-[400px] transition-colors">
          <h3 className="text-base md:text-lg font-bold text-gray-900 dark:text-white mb-1">
            Mix por Rama de Seguro
          </h3>
          <p className="text-xs md:text-sm text-gray-500 dark:text-gray-400 mb-4">
            Participación por tipo de riesgo comercializado.
          </p>
          <div className="flex-1 w-full min-h-0">
            {topRamas.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-gray-400">
                Sin producción en este período
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={topRamas}
                  layout="vertical"
                  margin={{ top: 4, right: 42, left: 8, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#94a3b8" strokeOpacity={0.18} />
                  <XAxis type="number" hide />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={135}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#64748b", fontSize: 12, fontWeight: 600 }}
                  />
                  <Tooltip content={<CustomTooltip />} cursor={{ fill: "rgba(148,163,184,0.1)" }} />
                  <Bar dataKey="value" name="Pólizas" radius={[0, 8, 8, 0]} barSize={22}>
                    {topRamas.map((_: any, index: number) => (
                      <Cell
                        key={`rama-${index}`}
                        fill={COLORES_RAMAS[index % COLORES_RAMAS.length]}
                      />
                    ))}
                    <LabelList
                      dataKey="value"
                      position="right"
                      fill="#64748b"
                      fontSize={12}
                      fontWeight="bold"
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      )}

      {/* 6. MEDIOS DE PAGO Y CALIDAD DE COBRANZA */}
      {visibilidad.pagos && (
        <div className="lg:col-span-2 bg-white dark:bg-gray-800 p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm flex flex-col transition-colors">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base md:text-lg font-bold text-gray-900 dark:text-white">
                Medios de Pago y Riesgo de Morosidad
              </h3>
              <p className="text-xs md:text-sm text-gray-500 dark:text-gray-400">
                Desglose entre cobro automático (tarjetas / CBU) y seguimiento manual (efectivo / cupón / transferencia).
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs font-bold">
              <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/40">
                Automático: {data?.kpis?.porcentajeCobroAutomatico ?? 0}%
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/40">
                Cuotas al día: {data?.kpis?.cuotas?.tasaCobranza ?? 100}%
              </span>
            </div>
          </div>

          {!data?.porFormaPago?.length ? (
            <div className="py-10 text-center text-sm text-gray-400">
              Sin medios de pago cargados en este período
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.porFormaPago}
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={88}
                      paddingAngle={3}
                      dataKey="value"
                      labelLine={false}
                      label={renderPorcentaje}
                    >
                      {data.porFormaPago.map((entry: any, idx: number) => (
                        <Cell
                          key={`fp-${idx}`}
                          fill={COLORES_PAGOS[entry.tipo] || "#94a3b8"}
                        />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-3">
                {data.porFormaPago.map((fp: any, idx: number) => (
                  <div key={idx} className="space-y-1">
                    <div className="flex items-center justify-between text-xs md:text-sm">
                      <span className="font-semibold text-gray-700 dark:text-gray-200 flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: COLORES_PAGOS[fp.tipo] || "#94a3b8" }}
                        />
                        {fp.name}
                      </span>
                      <span className="font-bold text-gray-900 dark:text-white">
                        {fp.value} <span className="text-gray-400 font-normal">({fp.porcentaje}%)</span>
                      </span>
                    </div>
                    <div className="w-full h-2 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.min(fp.porcentaje, 100)}%`,
                          backgroundColor: COLORES_PAGOS[fp.tipo] || "#94a3b8",
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}