"use client";

import { useEffect, useState, useMemo } from "react";
import {
  RefreshCw,
  TrendingUp,
  AlertTriangle,
  Eye,
  EyeOff,
  LayoutGrid,
  Calendar,
  FileText,
  FileSpreadsheet,
  ArrowUpRight,
  ArrowDownRight,
  Search,
  ShieldCheck,
  Users,
  CreditCard,
  Sparkles,
  CheckCircle2,
  Info,
  Filter,
  RotateCcw,
} from "lucide-react";
import GraficosGrid, { VisibilidadGraficos } from "@/components/estadisticas/GraficosGrid";
import TablasDesglose from "@/components/estadisticas/TablasDesglose";
import {
  exportarEstadisticasExcel,
  exportarEstadisticasPDF,
  DatosAgenciaPDF,
} from "@/components/estadisticas/exportar";
import { apiFetch } from "@/services/api";

export default function EstadisticasPage() {
  const [data, setData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);

  // Filtros cruzados
  const [periodo, setPeriodo] = useState<"mes" | "trimestre" | "anio" | "historico" | "personalizado">("historico");
  const [fechaInicio, setFechaInicio] = useState("");
  const [fechaFin, setFechaFin] = useState("");
  const [companiaId, setCompaniaId] = useState<string>("TODAS");
  const [tipoPoliza, setTipoPoliza] = useState<string>("TODAS");

  const [visibilidad, setVisibilidad] = useState<VisibilidadGraficos>({
    evolucion: true,
    radar: true,
    salud: true,
    companias: true,
    ramas: true,
    pagos: true,
  });

  const fetchEstadisticas = async () => {
    if (periodo === "personalizado" && (!fechaInicio || !fechaFin)) return;

    try {
      setIsRefreshing(true);
      setError("");

      const params = new URLSearchParams({ periodo });
      if (periodo === "personalizado") {
        params.set("inicio", fechaInicio);
        params.set("fin", fechaFin);
      }
      if (companiaId !== "TODAS") params.set("companiaId", companiaId);
      if (tipoPoliza !== "TODAS") params.set("tipoPoliza", tipoPoliza);

      const res = await apiFetch(`/api/estadisticas/graficos?${params.toString()}`);
      if (!res.ok) throw new Error("Error al cargar los datos");

      const json = await res.json();
      if (json && typeof json === "object") {
        setData(json);
      } else {
        throw new Error("Formato de datos inválido.");
      }
    } catch (err) {
      console.error(err);
      setError("No se pudieron cargar las estadísticas. Intentá nuevamente.");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    if (periodo !== "personalizado") {
      fetchEstadisticas();
    }
  }, [periodo, companiaId, tipoPoliza]);

  const limpiarFiltros = () => {
    setPeriodo("historico");
    setFechaInicio("");
    setFechaFin("");
    setCompaniaId("TODAS");
    setTipoPoliza("TODAS");
  };

  const filtrosTexto = useMemo(() => {
    const partes = [data?.meta?.periodoLabel || "Histórico"];
    if (companiaId !== "TODAS") {
      const cia = data?.meta?.filtrosDisponibles?.companias?.find(
        (c: any) => String(c.id) === companiaId
      );
      if (cia) partes.push(`Compañía: ${cia.nombre}`);
    }
    if (tipoPoliza !== "TODAS") partes.push(`Rama: ${tipoPoliza}`);
    return partes.join("  |  ");
  }, [data, companiaId, tipoPoliza]);

  const handleDescargarPDF = async () => {
    if (!data) return;
    try {
      setIsPrinting(true);
      await exportarEstadisticasPDF({
        data,
        filtrosTexto,
        elementId: "reporte-completo",
      });
    } catch (err) {
      console.error("Error al generar PDF:", err);
      alert("Hubo un error al generar el reporte PDF.");
    } finally {
      setIsPrinting(false);
    }
  };

  const handleDescargarExcel = () => {
    if (!data) return;
    exportarEstadisticasExcel({ data, filtrosTexto });
  };

  if (isLoading && !data) {
    return (
      <div className="flex h-full items-center justify-center p-8 min-h-[60vh]">
        <div className="flex flex-col items-center gap-3">
          <RefreshCw className="animate-spin text-emerald-600" size={40} />
          <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
            Calculando métricas de tu cartera...
          </p>
        </div>
      </div>
    );
  }

  const kpis = data?.kpis || {};
  const companiasDisponibles = data?.meta?.filtrosDisponibles?.companias || [];
  const ramasDisponibles = data?.meta?.filtrosDisponibles?.ramas || [];
  const hayFiltrosActivos =
    periodo !== "historico" || companiaId !== "TODAS" || tipoPoliza !== "TODAS";

  const togglesConfig: Array<{ key: keyof VisibilidadGraficos; label: string }> = [
    { key: "evolucion", label: "Evolución 12M" },
    { key: "radar", label: "Radar Renovaciones" },
    { key: "salud", label: "Salud de Cartera" },
    { key: "companias", label: "Compañías" },
    { key: "ramas", label: "Ramas" },
    { key: "pagos", label: "Medios de Pago" },
  ];

  return (
    <div
      id="reporte-completo"
      className="p-4 md:p-8 flex flex-col gap-6 min-h-screen transition-colors duration-300"
    >
      {/* CABECERA EJECUTIVA */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-black text-gray-900 dark:text-white tracking-tight">
            Inteligencia de Cartera
          </h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">
            Panel ejecutivo de producción, retención, cobranzas y reportes exportables.
          </p>
        </div>

        <div
          data-no-print="true"
          className="flex flex-wrap items-center gap-2 w-full lg:w-auto"
        >
          <button
            onClick={handleDescargarPDF}
            disabled={isPrinting || !data}
            className="flex-1 sm:flex-none justify-center flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2.5 rounded-xl text-xs md:text-sm font-bold transition-all shadow-sm active:scale-95 disabled:opacity-50"
          >
            <FileText size={16} />
            {isPrinting ? "Generando PDF..." : "Informe PDF"}
          </button>

          <button
            onClick={handleDescargarExcel}
            disabled={!data}
            className="flex-1 sm:flex-none justify-center flex items-center gap-2 bg-emerald-50 dark:bg-emerald-900/30 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50 px-4 py-2.5 rounded-xl text-xs md:text-sm font-bold transition-all active:scale-95 disabled:opacity-50"
          >
            <FileSpreadsheet size={16} />
            Excel Multi-Hoja
          </button>

          <button
            onClick={fetchEstadisticas}
            disabled={isRefreshing}
            title="Actualizar métricas"
            className="flex items-center justify-center gap-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 px-3.5 py-2.5 rounded-xl text-xs md:text-sm font-semibold hover:bg-gray-50 dark:hover:bg-gray-700 transition-all shadow-sm active:scale-95"
          >
            <RefreshCw
              size={16}
              className={isRefreshing ? "animate-spin text-emerald-600" : "text-gray-500 dark:text-gray-400"}
            />
            <span className="hidden sm:inline">Actualizar</span>
          </button>
        </div>
      </div>

      {/* BARRA DE FILTROS CRUZADOS */}
      <div
        data-no-print="true"
        className="bg-white dark:bg-gray-800 p-4 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm flex flex-col gap-4 transition-colors"
      >
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs md:text-sm font-bold text-gray-700 dark:text-gray-300 shrink-0">
            <Calendar size={16} className="text-emerald-600" />
            <span>Período:</span>
          </div>

          <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3 flex-1 justify-end">
            <div className="flex flex-wrap bg-gray-100 dark:bg-gray-900/60 p-1 rounded-xl gap-1">
              {(["mes", "trimestre", "anio", "historico", "personalizado"] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => setPeriodo(p)}
                  className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition-all ${
                    periodo === p
                      ? "bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm"
                      : "text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
                  }`}
                >
                  {p === "anio" ? "Este Año" : p === "historico" ? "Histórico" : p}
                </button>
              ))}
            </div>

            {periodo === "personalizado" && (
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 animate-in fade-in duration-200">
                <input
                  type="date"
                  value={fechaInicio}
                  onChange={(e) => setFechaInicio(e.target.value)}
                  className="flex-1 sm:flex-none border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-200 rounded-lg px-2.5 py-1.5 text-xs outline-none focus:border-emerald-500 bg-white dark:bg-gray-700"
                />
                <span className="text-gray-400 font-bold text-xs">a</span>
                <input
                  type="date"
                  value={fechaFin}
                  onChange={(e) => setFechaFin(e.target.value)}
                  className="flex-1 sm:flex-none border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-200 rounded-lg px-2.5 py-1.5 text-xs outline-none focus:border-emerald-500 bg-white dark:bg-gray-700"
                />
                <button
                  onClick={fetchEstadisticas}
                  disabled={!fechaInicio || !fechaFin}
                  className="bg-emerald-700 hover:bg-emerald-800 disabled:opacity-40 text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1"
                >
                  <Search size={13} /> Aplicar
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Segmentadores por Compañía y Rama */}
        <div className="pt-3 border-t border-gray-100 dark:border-gray-700/70 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            <span className="flex items-center gap-1.5 text-xs font-bold text-gray-500 dark:text-gray-400">
              <Filter size={14} /> Segmentar:
            </span>

            <select
              value={companiaId}
              onChange={(e) => setCompaniaId(e.target.value)}
              className="bg-gray-50 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-700 text-gray-800 dark:text-gray-200 text-xs font-semibold rounded-xl px-3 py-2 outline-none focus:border-emerald-500"
            >
              <option value="TODAS">Todas las compañías</option>
              {companiasDisponibles.map((c: any) => (
                <option key={c.id} value={String(c.id)}>
                  {c.nombre}
                </option>
              ))}
            </select>

            <select
              value={tipoPoliza}
              onChange={(e) => setTipoPoliza(e.target.value)}
              className="bg-gray-50 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-700 text-gray-800 dark:text-gray-200 text-xs font-semibold rounded-xl px-3 py-2 outline-none focus:border-emerald-500"
            >
              <option value="TODAS">Todas las ramas</option>
              {ramasDisponibles.map((rama: string) => (
                <option key={rama} value={rama}>
                  {rama}
                </option>
              ))}
            </select>

            {hayFiltrosActivos && (
              <button
                onClick={limpiarFiltros}
                className="inline-flex items-center gap-1 text-xs font-bold text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white px-2.5 py-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              >
                <RotateCcw size={13} /> Limpiar
              </button>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div
          data-no-print="true"
          className="bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 p-4 rounded-xl border border-red-100 dark:border-red-800/40 text-sm font-medium"
        >
          {error}
        </div>
      )}

      {/* FILA DE 5 KPIs EJECUTIVOS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        {/* KPI 1: Cartera / Producción */}
        <div className="bg-gradient-to-br from-emerald-600 to-emerald-800 rounded-2xl p-5 text-white shadow-md flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-100">
              {periodo === "historico" ? "Cartera Vigente" : "Producción Período"}
            </span>
            <TrendingUp size={18} className="text-emerald-200" />
          </div>
          <div className="mt-3">
            <p className="text-3xl font-black">
              {periodo === "historico" ? kpis.polizasVigentes ?? 0 : kpis.totalPolizasPeriodo ?? 0}
            </p>
            {periodo === "historico" ? (
              <p className="text-xs text-emerald-100/90 mt-1">
                de {kpis.totalPolizasHistorico ?? 0} pólizas históricas
              </p>
            ) : (
              <div className="inline-flex items-center gap-1 mt-1.5 bg-white/15 px-2 py-0.5 rounded-md text-[11px] font-bold">
                {(kpis.tendenciaPorcentaje ?? 0) >= 0 ? (
                  <>
                    <ArrowUpRight size={13} className="text-emerald-200" />
                    +{kpis.tendenciaPorcentaje ?? 0}% vs anterior
                  </>
                ) : (
                  <>
                    <ArrowDownRight size={13} className="text-red-200" />
                    {kpis.tendenciaPorcentaje ?? 0}% vs anterior
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* KPI 2: Tasa de Retención */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-5 border border-gray-100 dark:border-gray-700 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Tasa de Retención
            </span>
            <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400">
              <ShieldCheck size={16} />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-3xl font-black text-gray-900 dark:text-white">
              {kpis.tasaRetencion ?? 0}%
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              {kpis.renovadas ?? 0} renovadas · {(kpis.vencidas ?? 0) + (kpis.anuladas ?? 0)} bajas/venc.
            </p>
          </div>
        </div>

        {/* KPI 3: Cross-Selling */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-5 border border-gray-100 dark:border-gray-700 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Pólizas / Cliente
            </span>
            <div className="p-2 rounded-lg bg-violet-50 dark:bg-violet-900/30 text-violet-600 dark:text-violet-400">
              <Users size={16} />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-3xl font-black text-gray-900 dark:text-white">
              {kpis.polizasPorCliente ?? 0}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              {kpis.aseguradosConPolizaActiva ?? 0} activos · {kpis.clientesMonopoliza ?? 0} con 1 póliza
            </p>
          </div>
        </div>

        {/* KPI 4: Calidad de Cobranza */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-5 border border-gray-100 dark:border-gray-700 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Cobranza y Débito
            </span>
            <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400">
              <CreditCard size={16} />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-3xl font-black text-gray-900 dark:text-white">
              {kpis.cuotas?.tasaCobranza ?? 100}%
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Débito auto: {kpis.porcentajeCobroAutomatico ?? 0}% · {kpis.cuotas?.vencidasImpagas ?? 0} impagas
            </p>
          </div>
        </div>

        {/* KPI 5: Siniestralidad */}
        <div
          className={`rounded-2xl p-5 border shadow-sm flex flex-col justify-between ${
            (kpis.siniestrosAbiertos ?? 0) > 0
              ? "bg-gradient-to-br from-orange-500 to-red-600 text-white border-orange-400/40"
              : "bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700"
          }`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`text-[11px] font-bold uppercase tracking-wider ${
                (kpis.siniestrosAbiertos ?? 0) > 0
                  ? "text-orange-100"
                  : "text-gray-500 dark:text-gray-400"
              }`}
            >
              Siniestros Abiertos
            </span>
            <AlertTriangle
              size={18}
              className={
                (kpis.siniestrosAbiertos ?? 0) > 0
                  ? "text-orange-100"
                  : "text-gray-400 dark:text-gray-500"
              }
            />
          </div>
          <div className="mt-3">
            <p
              className={`text-3xl font-black ${
                (kpis.siniestrosAbiertos ?? 0) > 0
                  ? "text-white"
                  : "text-gray-900 dark:text-white"
              }`}
            >
              {kpis.siniestrosAbiertos ?? 0}
            </p>
            <p
              className={`text-xs mt-1 ${
                (kpis.siniestrosAbiertos ?? 0) > 0
                  ? "text-orange-50/90"
                  : "text-gray-500 dark:text-gray-400"
              }`}
            >
              Siniestralidad: {kpis.tasaSiniestralidad ?? 0}% de la cartera
            </p>
          </div>
        </div>
      </div>

      {/* PANEL DE DIAGNÓSTICO AUTOMÁTICO (INSIGHTS) */}
      {Array.isArray(data?.insights) && data.insights.length > 0 && (
        <div className="bg-white dark:bg-gray-800 p-5 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles size={17} className="text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">
              Diagnóstico Inteligente de Cartera
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {data.insights.map((ins: any, idx: number) => {
              const estilos: Record<string, string> = {
                warning:
                  "bg-amber-50/80 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/50 text-amber-900 dark:text-amber-200",
                opportunity:
                  "bg-violet-50/80 dark:bg-violet-950/30 border-violet-200 dark:border-violet-800/50 text-violet-900 dark:text-violet-200",
                success:
                  "bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/50 text-emerald-900 dark:text-emerald-200",
                info:
                  "bg-sky-50/80 dark:bg-sky-950/30 border-sky-200 dark:border-sky-800/50 text-sky-900 dark:text-sky-200",
              };
              const Icono =
                ins.tipo === "warning"
                  ? AlertTriangle
                  : ins.tipo === "success"
                  ? CheckCircle2
                  : ins.tipo === "opportunity"
                  ? Sparkles
                  : Info;

              return (
                <div
                  key={idx}
                  className={`p-3.5 rounded-xl border flex items-start gap-3 ${estilos[ins.tipo] || estilos.info}`}
                >
                  <Icono size={17} className="shrink-0 mt-0.5 opacity-80" />
                  <div className="min-w-0">
                    <p className="text-xs md:text-sm font-bold leading-snug">{ins.titulo}</p>
                    <p className="text-xs opacity-85 mt-1 leading-relaxed">{ins.descripcion}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SELECTOR DE GRÁFICOS VISIBLES */}
      <div
        data-no-print="true"
        className="bg-white dark:bg-gray-800 p-4 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2 text-xs md:text-sm font-bold text-gray-700 dark:text-gray-300 shrink-0">
          <LayoutGrid size={16} className="text-gray-400" />
          <span>Gráficos visibles:</span>
        </div>
        <div className="flex flex-wrap gap-2 w-full md:w-auto">
          {togglesConfig.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setVisibilidad((prev) => ({ ...prev, [key]: !prev[key] }))}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                visibilidad[key]
                  ? "bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/40"
                  : "bg-gray-50 dark:bg-gray-900/50 text-gray-400 dark:text-gray-500 border-gray-200 dark:border-gray-700 opacity-65"
              }`}
            >
              {visibilidad[key] ? <Eye size={13} /> : <EyeOff size={13} />}
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* GRILLA DE GRÁFICOS BI */}
      <GraficosGrid data={data} visibilidad={visibilidad} />

      {/* TABLAS DE DESGLOSE ACCIONABLES */}
      <TablasDesglose
        porCompania={data?.porCompania || []}
        porTipo={data?.porTipo || []}
      />
    </div>
  );
}