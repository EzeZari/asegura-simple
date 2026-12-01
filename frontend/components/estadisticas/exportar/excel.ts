import * as XLSX from "xlsx";
import { ParametrosExportacion } from "./types";
import {
  extraerValorNumerico,
  formatearFechaArchivo,
  generarSlugPeriodo,
  resolverProductorSync,
  valorNoVacio,
} from "./helpers";

const ajustarAnchoColumnas = (filas: Record<string, any>[]) => {
  if (!filas.length) return [];
  const claves = Object.keys(filas[0]);
  return claves.map((clave) => {
    const maxLen = Math.max(
      clave.length,
      ...filas.map((f) => String(f[clave] ?? "").length)
    );
    return { wch: Math.min(Math.max(maxLen + 3, 12), 48) };
  });
};

const sanitizarNombreHoja = (nombre: string) =>
  nombre.replace(/[\\/*?:[\]]/g, "").slice(0, 31);

const agregarHoja = (
  wb: XLSX.WorkBook,
  nombre: string,
  filas: Record<string, any>[]
) => {
  if (!filas.length) return;
  const ws = XLSX.utils.json_to_sheet(filas);
  ws["!cols"] = ajustarAnchoColumnas(filas);
  XLSX.utils.book_append_sheet(wb, ws, sanitizarNombreHoja(nombre));
};

/**
 * Exporta todas las métricas, tablas e insights del panel a un Excel (.xlsx) multi-hoja.
 */
export function exportarEstadisticasExcel(params: ParametrosExportacion) {
  const { data, filtrosTexto, nombreAgencia, agencia, productor } = params || {};
  if (!data) return;

  const prodResuelto = resolverProductorSync(data, productor);
  const wb = XLSX.utils.book_new();
  const kpis = data.kpis || {};

  const nombreAgenciaFinal =
    valorNoVacio(agencia?.nombre) ||
    valorNoVacio(nombreAgencia) ||
    valorNoVacio(data?.meta?.agencia?.nombre) ||
    valorNoVacio(data?.meta?.agenciaNombre) ||
    "Mi Agencia";

  const nombreProductorFinal = [prodResuelto.nombre, prodResuelto.apellido]
    .filter(Boolean)
    .join(" ")
    .trim();

  const resumenRows: Record<string, any>[] = [
    { Indicador: "Agencia", Valor: nombreAgenciaFinal },
    ...(valorNoVacio(agencia?.cuit)
      ? [{ Indicador: "CUIT Agencia", Valor: agencia!.cuit }]
      : []),
    ...(valorNoVacio(agencia?.email)
      ? [{ Indicador: "Email Agencia", Valor: agencia!.email }]
      : []),
    ...(valorNoVacio(agencia?.telefono)
      ? [{ Indicador: "Teléfono Agencia", Valor: agencia!.telefono }]
      : []),
    ...(nombreProductorFinal
      ? [{ Indicador: "Productor", Valor: nombreProductorFinal }]
      : []),
    ...(valorNoVacio(prodResuelto.email)
      ? [{ Indicador: "Email Productor", Valor: prodResuelto.email }]
      : []),
    {
      Indicador: "Fecha de Emisión",
      Valor: new Date().toLocaleString("es-AR", { hour12: false }),
    },
    {
      Indicador: "Filtros Aplicados",
      Valor: filtrosTexto || data?.meta?.periodoLabel || "Histórico",
    },
    { Indicador: "Pólizas Vigentes", Valor: kpis.polizasVigentes ?? 0 },
    { Indicador: "Producción del Período", Valor: kpis.totalPolizasPeriodo ?? 0 },
    { Indicador: "Total Pólizas Históricas", Valor: kpis.totalPolizasHistorico ?? 0 },
    {
      Indicador: "Variación vs Período Anterior (%)",
      Valor: `${kpis.tendenciaPorcentaje ?? 0}%`,
    },
    { Indicador: "Tasa de Retención (%)", Valor: `${kpis.tasaRetencion ?? 0}%` },
    { Indicador: "Pólizas Renovadas", Valor: kpis.renovadas ?? 0 },
    { Indicador: "Pólizas Vencidas", Valor: kpis.vencidas ?? 0 },
    { Indicador: "Pólizas Anuladas", Valor: kpis.anuladas ?? 0 },
    {
      Indicador: "Pólizas por Cliente (Cross-Selling)",
      Valor: kpis.polizasPorCliente ?? 0,
    },
    {
      Indicador: "Asegurados con Póliza Activa",
      Valor: kpis.aseguradosConPolizaActiva ?? 0,
    },
    {
      Indicador: "Clientes Monopóliza (Oportunidad)",
      Valor: kpis.clientesMonopoliza ?? 0,
    },
    {
      Indicador: "Tasa de Cobranza (%)",
      Valor: `${kpis.cuotas?.tasaCobranza ?? 100}%`,
    },
    {
      Indicador: "Cuotas Vencidas Impagas",
      Valor: kpis.cuotas?.vencidasImpagas ?? 0,
    },
    {
      Indicador: "Adhesión a Débito Automático (%)",
      Valor: `${kpis.porcentajeCobroAutomatico ?? 0}%`,
    },
    {
      Indicador: "Siniestros Abiertos",
      Valor: kpis.siniestrosAbiertos ?? data?.siniestrosAbiertos ?? 0,
    },
    {
      Indicador: "Tasa de Siniestralidad (%)",
      Valor: `${kpis.tasaSiniestralidad ?? 0}%`,
    },
  ];
  agregarHoja(wb, "Resumen Ejecutivo", resumenRows);

  if (Array.isArray(data.insights) && data.insights.length > 0) {
    agregarHoja(
      wb,
      "Diagnóstico",
      data.insights.map((ins: any) => ({
        Categoría: String(ins.tipo || "info").toUpperCase(),
        Título: ins.titulo ?? "-",
        Descripción: ins.descripcion ?? "-",
      }))
    );
  }

  if (Array.isArray(data.porCompania) && data.porCompania.length > 0) {
    agregarHoja(
      wb,
      "Por Compañía",
      data.porCompania.map((c: any) => ({
        Compañía: c.name ?? c.nombre ?? "-",
        "Total Pólizas": Number(c.value ?? c.total ?? 0),
        ...(c.vigentes !== undefined ? { Vigentes: Number(c.vigentes) } : {}),
        ...(c.vencidas !== undefined ? { Vencidas: Number(c.vencidas) } : {}),
        ...(c.anuladas !== undefined ? { Anuladas: Number(c.anuladas) } : {}),
        ...(c.siniestros !== undefined ? { Siniestros: Number(c.siniestros) } : {}),
        ...(c.porcentaje !== undefined
          ? { "Participación (%)": `${c.porcentaje}%` }
          : {}),
      }))
    );
  }

  if (Array.isArray(data.porTipo) && data.porTipo.length > 0) {
    agregarHoja(
      wb,
      "Por Rama",
      data.porTipo.map((r: any) => ({
        "Rama / Tipo": r.name ?? r.nombre ?? "-",
        "Total Pólizas": Number(r.value ?? r.total ?? 0),
        ...(r.vigentes !== undefined ? { Vigentes: Number(r.vigentes) } : {}),
        ...(r.vencidas !== undefined ? { Vencidas: Number(r.vencidas) } : {}),
        ...(r.siniestros !== undefined ? { Siniestros: Number(r.siniestros) } : {}),
        ...(r.porcentaje !== undefined
          ? { "Participación (%)": `${r.porcentaje}%` }
          : {}),
      }))
    );
  }

  if (Array.isArray(data.porEstado) && data.porEstado.length > 0) {
    agregarHoja(
      wb,
      "Salud Cartera",
      data.porEstado.map((e: any) => ({
        Estado: e.name ?? "-",
        Cantidad: Number(e.value ?? 0),
      }))
    );
  }

  const evolucion = data.evolucionMensual || data.evolucion;
  if (Array.isArray(evolucion) && evolucion.length > 0) {
    agregarHoja(
      wb,
      "Evolución 12M",
      evolucion.map((e: any) => ({
        Mes: e.mes ?? e.label ?? e.name ?? "-",
        Pólizas: extraerValorNumerico(e, [
          "nuevas",
          "produccion",
          "polizas",
          "emitidas",
          "emisiones",
          "altas",
          "cantidad",
          "total",
          "value",
        ]),
      }))
    );
  }

  const radar =
    data.radarRenovaciones ||
    data.proyeccionRenovaciones ||
    data.proximosVencimientos;
  if (Array.isArray(radar) && radar.length > 0) {
    agregarHoja(
      wb,
      "Radar Renovaciones",
      radar.map((r: any) => ({
        Mes: r.mes ?? r.label ?? r.name ?? "-",
        "Pólizas a Renovar": extraerValorNumerico(r, [
          "cantidad",
          "vencimientos",
          "renovaciones",
          "polizas",
          "total",
          "value",
        ]),
      }))
    );
  }

  const pagos = data.porFormaPago || data.mediosPago || data.formasPago;
  if (Array.isArray(pagos) && pagos.length > 0) {
    agregarHoja(
      wb,
      "Medios de Pago",
      pagos.map((p: any) => ({
        "Medio de Pago": p.name ?? p.nombre ?? "-",
        Cantidad: Number(p.value ?? p.cantidad ?? 0),
        ...(p.porcentaje !== undefined
          ? { "Participación (%)": `${p.porcentaje}%` }
          : {}),
      }))
    );
  }

  const slug = generarSlugPeriodo(data?.meta?.periodoLabel);
  XLSX.writeFile(wb, `Reporte_Estadisticas_${slug}_${formatearFechaArchivo()}.xlsx`);
}