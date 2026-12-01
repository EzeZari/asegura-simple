import { FilaTabla, ParametrosExportacion } from "./types";
import {
  cargarImagenComoDataUrl,
  cargarLogoAseguraSimple,
  extraerValorNumerico,
  formatearFechaArchivo,
  generarSlugPeriodo,
  limpiarTextoPDF,
  resolverAgenciaAsync,
  resolverProductorSync,
} from "./helpers";
import { PDF_COLORS as C, PdfBuilder } from "./pdfCanvas";

/**
 * Genera el Informe Ejecutivo de Cartera en formato A4 vectorial.
 */
export async function exportarEstadisticasPDF(params: ParametrosExportacion) {
  const { data, filtrosTexto, productor } = params || {};
  if (!data) {
    throw new Error("No hay datos disponibles para generar el informe PDF.");
  }

  const [agenciaResuelta, logoEscudo] = await Promise.all([
    resolverAgenciaAsync(params),
    cargarLogoAseguraSimple(),
  ]);
  const productorResuelto = resolverProductorSync(data, productor);
  const logoAgenciaImg = await cargarImagenComoDataUrl(agenciaResuelta.logoUrl);

  const jspdfModule = await import("jspdf");
  const JsPDF = jspdfModule.default || jspdfModule.jsPDF;
  const pdf = new JsPDF({ orientation: "p", unit: "mm", format: "a4" });

  const agenciaNombre = limpiarTextoPDF(agenciaResuelta.nombre || "Mi Agencia");
  const productorNombre = limpiarTextoPDF(
    [productorResuelto.nombre, productorResuelto.apellido]
      .filter(Boolean)
      .join(" ")
      .trim() || "Productor Asesor"
  );

  const ahora = new Date();
  const fechaEmision = ahora.toLocaleDateString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  const horaEmision = ahora.toLocaleTimeString("es-AR", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const filtrosLabel = limpiarTextoPDF(
    filtrosTexto || data?.meta?.periodoLabel || "Histórico completo"
  );

  const b = new PdfBuilder(pdf, { agenciaNombre, fechaEmision, logoEscudo });
  const { M, CONTENT_W, PAGE_W } = b;
  const kpis = data.kpis || {};

  // 1. Encabezado corporativo
  b.dibujarHeaderPrincipal(
    horaEmision,
    data?.meta?.periodoLabel || "Histórico completo"
  );

  // 2. Ficha de Agencia y Productor
  const cardH = 32;
  pdf.setFillColor(...C.slate50);
  pdf.setDrawColor(...C.slate200);
  pdf.setLineWidth(0.35);
  pdf.roundedRect(M, b.y, CONTENT_W, cardH, 2.4, 2.4, "FD");

  const midX = M + CONTENT_W / 2;
  pdf.line(midX, b.y + 4, midX, b.y + cardH - 4);

  let leftTextX = M + 4.5;
  if (logoAgenciaImg) {
    const boxSize = 18;
    pdf.setFillColor(...C.white);
    pdf.setDrawColor(...C.slate200);
    pdf.roundedRect(M + 4, b.y + 7, boxSize, boxSize, 2, 2, "FD");
    b.dibujarImagenContenida(logoAgenciaImg, M + 4, b.y + 7, boxSize, boxSize, 1.5);
    leftTextX = M + 25;
  }

  const emailAgencia =
    agenciaResuelta.email || productorResuelto.email || "No informado";
  const telAgencia =
    agenciaResuelta.telefono || productorResuelto.telefono || "No informado";

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(7);
  pdf.setTextColor(...C.emerald);
  pdf.text("DATOS DE LA AGENCIA", leftTextX, b.y + 6.2);

  pdf.setFontSize(10.5);
  pdf.setTextColor(...C.slate900);
  pdf.text(agenciaNombre.slice(0, 34), leftTextX, b.y + 11.8);

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(7.8);
  pdf.setTextColor(...C.slate700);
  pdf.text(
    `CUIT / Matrícula: ${limpiarTextoPDF(agenciaResuelta.cuit || "No informado")}`,
    leftTextX,
    b.y + 17
  );
  pdf.text(`Email: ${limpiarTextoPDF(emailAgencia)}`, leftTextX, b.y + 21.8);
  pdf.text(`Teléfono: ${limpiarTextoPDF(telAgencia)}`, leftTextX, b.y + 26.6);

  const rightTextX = midX + 5;
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(7);
  pdf.setTextColor(...C.emerald);
  pdf.text("PRODUCTOR RESPONSABLE Y ALCANCE", rightTextX, b.y + 6.2);

  pdf.setFontSize(10.5);
  pdf.setTextColor(...C.slate900);
  pdf.text(productorNombre.slice(0, 34), rightTextX, b.y + 11.8);

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(7.8);
  pdf.setTextColor(...C.slate700);
  pdf.text(
    `Email: ${limpiarTextoPDF(
      productorResuelto.email || agenciaResuelta.email || "No informado"
    )}`,
    rightTextX,
    b.y + 17
  );
  const planTexto = productorResuelto.plan
    ? `Plan ${productorResuelto.plan}`
    : "Cuenta Activa";
  const telProd = productorResuelto.telefono || agenciaResuelta.telefono;
  pdf.text(
    telProd
      ? `Tel: ${limpiarTextoPDF(telProd)}  |  ${limpiarTextoPDF(planTexto)}`
      : limpiarTextoPDF(planTexto),
    rightTextX,
    b.y + 21.8
  );

  const filtrosCorto =
    filtrosLabel.length > 52 ? filtrosLabel.slice(0, 49) + "..." : filtrosLabel;
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(7.4);
  pdf.setTextColor(...C.slate500);
  pdf.text(`Filtros: ${filtrosCorto}`, rightTextX, b.y + 26.6);

  b.y += cardH + 6.5;

  // 3. Sección 01: KPIs
  let seccionNum = 1;
  b.dibujarTituloSeccion(
    String(seccionNum++).padStart(2, "0"),
    "Resumen Ejecutivo de Indicadores Clave",
    "Fotografía consolidada de producción, retención, cobranzas y siniestralidad.",
    48
  );

  const kpiCards = [
    {
      label: "CARTERA VIGENTE",
      valor: String(kpis.polizasVigentes ?? 0),
      detalle: `De ${kpis.totalPolizasHistorico ?? 0} pólizas históricas`,
      color: C.emerald,
      bg: C.emeraldSoft,
    },
    {
      label: "PRODUCCIÓN DEL PERÍODO",
      valor: String(kpis.totalPolizasPeriodo ?? 0),
      detalle: `Variación vs anterior: ${
        (kpis.tendenciaPorcentaje ?? 0) >= 0 ? "+" : ""
      }${kpis.tendenciaPorcentaje ?? 0}%`,
      color: C.blue,
      bg: C.blueSoft,
    },
    {
      label: "TASA DE RETENCIÓN",
      valor: `${kpis.tasaRetencion ?? 0}%`,
      detalle: `${kpis.renovadas ?? 0} renovadas · ${
        (kpis.vencidas ?? 0) + (kpis.anuladas ?? 0)
      } venc./anul.`,
      color: C.emeraldDark,
      bg: C.slate50,
    },
    {
      label: "CROSS-SELLING (PÓL./CLI.)",
      valor: String(kpis.polizasPorCliente ?? 0),
      detalle: `${kpis.aseguradosConPolizaActiva ?? 0} activos · ${
        kpis.clientesMonopoliza ?? 0
      } monopóliza`,
      color: C.violet,
      bg: C.violetSoft,
    },
    {
      label: "COBRANZA Y DÉBITO AUTO",
      valor: `${kpis.cuotas?.tasaCobranza ?? 100}%`,
      detalle: `Débito: ${kpis.porcentajeCobroAutomatico ?? 0}% · ${
        kpis.cuotas?.vencidasImpagas ?? 0
      } cuotas impagas`,
      color: C.amber,
      bg: C.amberSoft,
    },
    {
      label: "SINIESTROS ABIERTOS",
      valor: String(kpis.siniestrosAbiertos ?? data?.siniestrosAbiertos ?? 0),
      detalle: `Tasa de siniestralidad: ${kpis.tasaSiniestralidad ?? 0}%`,
      color: (kpis.siniestrosAbiertos ?? 0) > 0 ? C.red : C.emerald,
      bg: (kpis.siniestrosAbiertos ?? 0) > 0 ? C.redSoft : C.emeraldSoft,
    },
  ];

  const gap = 4;
  const boxW = (CONTENT_W - gap * 2) / 3;
  const boxH = 21;

  kpiCards.forEach((card, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const bx = M + col * (boxW + gap);
    const by = b.y + row * (boxH + gap);

    pdf.setFillColor(...card.bg);
    pdf.setDrawColor(...C.slate200);
    pdf.setLineWidth(0.3);
    pdf.roundedRect(bx, by, boxW, boxH, 2, 2, "FD");

    pdf.setFillColor(...card.color);
    pdf.roundedRect(bx, by, boxW, 1.5, 0.7, 0.7, "F");

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(6.6);
    pdf.setTextColor(...C.slate500);
    pdf.text(card.label, bx + 3.5, by + 6);

    pdf.setFontSize(14.5);
    pdf.setTextColor(...C.slate900);
    pdf.text(limpiarTextoPDF(card.valor), bx + 3.5, by + 13.4);

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(6.9);
    pdf.setTextColor(...C.slate700);
    pdf.text(limpiarTextoPDF(card.detalle).slice(0, 34), bx + 3.5, by + 18.6);
  });

  b.y += boxH * 2 + gap + 7;

  // 4. Sección 02: Diagnóstico Inteligente
  if (Array.isArray(data.insights) && data.insights.length > 0) {
    b.dibujarTituloSeccion(
      String(seccionNum++).padStart(2, "0"),
      "Diagnóstico Inteligente y Oportunidades",
      "Hallazgos automáticos detectados sobre la cartera analizada.",
      22
    );

    data.insights.forEach((ins: any) => {
      const titulo = limpiarTextoPDF(ins.titulo);
      const descLines = pdf.splitTextToSize(
        limpiarTextoPDF(ins.descripcion),
        CONTENT_W - 12
      );
      const itemH = 7.5 + descLines.length * 3.8 + 2.8;
      b.asegurarEspacio(itemH + 2.5);

      const tipo = String(ins.tipo || "info").toLowerCase();
      const palette =
        tipo === "warning"
          ? { bg: C.amberSoft, bar: C.amber, tag: "ATENCIÓN" }
          : tipo === "opportunity"
          ? { bg: C.violetSoft, bar: C.violet, tag: "OPORTUNIDAD" }
          : tipo === "success"
          ? { bg: C.emeraldSoft, bar: C.emerald, tag: "FORTALEZA" }
          : { bg: C.blueSoft, bar: C.blue, tag: "ANÁLISIS" };

      pdf.setFillColor(...palette.bg);
      pdf.setDrawColor(...C.slate200);
      pdf.setLineWidth(0.25);
      pdf.roundedRect(M, b.y, CONTENT_W, itemH, 1.8, 1.8, "FD");

      pdf.setFillColor(...palette.bar);
      pdf.roundedRect(M, b.y, 2.2, itemH, 0.9, 0.9, "F");

      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(8.3);
      pdf.setTextColor(...C.slate900);
      pdf.text(titulo, M + 5.8, b.y + 5.4);

      pdf.setFontSize(6.5);
      pdf.setTextColor(...palette.bar);
      pdf.text(palette.tag, PAGE_W - M - 3, b.y + 5.2, { align: "right" });

      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(7.6);
      pdf.setTextColor(...C.slate700);
      pdf.text(descLines, M + 5.8, b.y + 9.8);

      b.y += itemH + 2.8;
    });

    b.y += 3;
  }

  // 5. Sección 03: Gráficos Vectoriales (Evolución 12M + Radar Renovaciones)
  const evolucionRaw = data.evolucionMensual || data.evolucion || [];
  const radarRaw =
    data.radarRenovaciones ||
    data.proyeccionRenovaciones ||
    data.proximosVencimientos ||
    [];

  const evolucionItems = Array.isArray(evolucionRaw)
    ? evolucionRaw.map((e: any) => ({
        label: String(e.mes ?? e.label ?? e.name ?? "-"),
        value: extraerValorNumerico(e, [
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
    : [];

  const radarItems = Array.isArray(radarRaw)
    ? radarRaw.map((r: any) => ({
        label: String(r.mes ?? r.label ?? r.name ?? "-"),
        value: extraerValorNumerico(r, [
          "cantidad",
          "vencimientos",
          "renovaciones",
          "polizas",
          "total",
          "value",
        ]),
      }))
    : [];

  if (evolucionItems.length > 0 || radarItems.length > 0) {
    const chartH = 54;
    b.dibujarTituloSeccion(
      String(seccionNum++).padStart(2, "0"),
      "Evolución de Producción y Radar de Renovaciones",
      "Comportamiento histórico de emisiones y proyección de vencimientos a gestionar.",
      chartH + 4
    );

    if (evolucionItems.length > 0 && radarItems.length > 0) {
      const evoW = 112;
      const radW = CONTENT_W - evoW - 4;
      b.dibujarGraficoBarras(
        "Evolución Mensual (Últimos 12 Meses)",
        "Pólizas emitidas por mes",
        evolucionItems,
        M,
        b.y,
        evoW,
        chartH,
        C.emerald,
        false
      );
      b.dibujarGraficoBarras(
        "Radar de Renovaciones",
        "Próximos vencimientos (pico en ámbar)",
        radarItems,
        M + evoW + 4,
        b.y,
        radW,
        chartH,
        C.blue,
        true
      );
    } else if (evolucionItems.length > 0) {
      b.dibujarGraficoBarras(
        "Evolución Mensual (Últimos 12 Meses)",
        "Pólizas emitidas por mes",
        evolucionItems,
        M,
        b.y,
        CONTENT_W,
        chartH,
        C.emerald,
        false
      );
    } else {
      b.dibujarGraficoBarras(
        "Radar de Próximas Renovaciones",
        "Proyección de vencimientos a gestionar (pico en ámbar)",
        radarItems,
        M,
        b.y,
        CONTENT_W,
        chartH,
        C.blue,
        true
      );
    }
    b.y += chartH + 7;
  }

  // 6. Sección 04: Desglose por Compañía
  if (Array.isArray(data.porCompania) && data.porCompania.length > 0) {
    b.dibujarTituloSeccion(
      String(seccionNum++).padStart(2, "0"),
      "Desglose de Producción por Compañía Aseguradora",
      "Distribución de pólizas, vigencia, siniestros y participación relativa.",
      28
    );

    const totalCias = data.porCompania.reduce(
      (acc: number, c: any) => acc + Number(c.value ?? c.total ?? 0),
      0
    );
    const totalVig = data.porCompania.reduce(
      (acc: number, c: any) => acc + Number(c.vigentes ?? 0),
      0
    );
    const totalInact = data.porCompania.reduce(
      (acc: number, c: any) =>
        acc + Number(c.vencidas ?? 0) + Number(c.anuladas ?? 0),
      0
    );
    const totalSin = data.porCompania.reduce(
      (acc: number, c: any) => acc + Number(c.siniestros ?? 0),
      0
    );

    const filasCia: FilaTabla[] = data.porCompania.map((c: any) => {
      const val = Number(c.value ?? c.total ?? 0);
      const pct =
        c.porcentaje !== undefined
          ? Number(c.porcentaje)
          : totalCias > 0
          ? Math.round((val / totalCias) * 1000) / 10
          : 0;
      const inact = Number(c.vencidas ?? 0) + Number(c.anuladas ?? 0);

      return {
        celdas: [
          c.name ?? c.nombre ?? "-",
          String(val),
          c.vigentes !== undefined ? String(c.vigentes) : "-",
          c.vencidas !== undefined || c.anuladas !== undefined
            ? String(inact)
            : "-",
          c.siniestros !== undefined ? String(c.siniestros) : "-",
          `${pct}%`,
        ],
        barraPct: pct,
      };
    });

    filasCia.push({
      celdas: [
        "TOTAL GENERAL",
        String(totalCias),
        totalVig > 0 ? String(totalVig) : "-",
        totalInact > 0 ? String(totalInact) : "-",
        totalSin > 0 ? String(totalSin) : "-",
        "100%",
      ],
      esTotal: true,
    });

    b.dibujarTabla(
      [
        { header: "Compañía", width: 64, align: "left" },
        { header: "Total", width: 20, align: "right" },
        { header: "Vigentes", width: 22, align: "right" },
        { header: "Venc./Anul.", width: 24, align: "right" },
        { header: "Siniestros", width: 22, align: "right" },
        { header: "Participación", width: 30, align: "right" },
      ],
      filasCia
    );
  }

  // 7. Sección 05: Desglose por Rama
  if (Array.isArray(data.porTipo) && data.porTipo.length > 0) {
    b.dibujarTituloSeccion(
      String(seccionNum++).padStart(2, "0"),
      "Desglose por Rama de Seguro",
      "Volumen comercializado por línea de negocio y composición de riesgo.",
      28
    );

    const totalRamas = data.porTipo.reduce(
      (acc: number, r: any) => acc + Number(r.value ?? r.total ?? 0),
      0
    );
    const totalVigR = data.porTipo.reduce(
      (acc: number, r: any) => acc + Number(r.vigentes ?? 0),
      0
    );
    const totalVencR = data.porTipo.reduce(
      (acc: number, r: any) => acc + Number(r.vencidas ?? 0),
      0
    );
    const totalSinR = data.porTipo.reduce(
      (acc: number, r: any) => acc + Number(r.siniestros ?? 0),
      0
    );

    const filasRama: FilaTabla[] = data.porTipo.map((r: any) => {
      const val = Number(r.value ?? r.total ?? 0);
      const pct =
        r.porcentaje !== undefined
          ? Number(r.porcentaje)
          : totalRamas > 0
          ? Math.round((val / totalRamas) * 1000) / 10
          : 0;

      return {
        celdas: [
          r.name ?? r.nombre ?? "-",
          String(val),
          r.vigentes !== undefined ? String(r.vigentes) : "-",
          r.vencidas !== undefined ? String(r.vencidas) : "-",
          r.siniestros !== undefined ? String(r.siniestros) : "-",
          `${pct}%`,
        ],
        barraPct: pct,
      };
    });

    filasRama.push({
      celdas: [
        "TOTAL GENERAL",
        String(totalRamas),
        totalVigR > 0 ? String(totalVigR) : "-",
        totalVencR > 0 ? String(totalVencR) : "-",
        totalSinR > 0 ? String(totalSinR) : "-",
        "100%",
      ],
      esTotal: true,
    });

    b.dibujarTabla(
      [
        { header: "Rama / Tipo de Póliza", width: 64, align: "left" },
        { header: "Total", width: 20, align: "right" },
        { header: "Vigentes", width: 22, align: "right" },
        { header: "Vencidas", width: 24, align: "right" },
        { header: "Siniestros", width: 22, align: "right" },
        { header: "Participación", width: 30, align: "right" },
      ],
      filasRama
    );
  }

  // 8. Sección 06: Salud de Cartera y Medios de Pago (lado a lado)
  const porEstado = Array.isArray(data.porEstado) ? data.porEstado : [];
  const porPago =
    data.porFormaPago || data.mediosPago || data.formasPago || [];

  if (porEstado.length > 0 || porPago.length > 0) {
    const maxFilas = Math.max(porEstado.length, porPago.length);
    const altoEstimado = 8 + maxFilas * 6.5;

    b.dibujarTituloSeccion(
      String(seccionNum++).padStart(2, "0"),
      "Salud de Cartera y Medios de Pago",
      "Estado operativo de las pólizas y canales de cobro configurados.",
      Math.min(altoEstimado, 95)
    );

    const totalEst = porEstado.reduce(
      (acc: number, e: any) => acc + Number(e.value ?? 0),
      0
    );
    const filasEst: FilaTabla[] = porEstado.map((e: any) => {
      const val = Number(e.value ?? 0);
      const pct = totalEst > 0 ? Math.round((val / totalEst) * 1000) / 10 : 0;
      return {
        celdas: [e.name ?? "-", String(val), `${pct}%`],
        barraPct: pct,
      };
    });

    const totalPag = Array.isArray(porPago)
      ? porPago.reduce(
          (acc: number, p: any) => acc + Number(p.value ?? p.cantidad ?? 0),
          0
        )
      : 0;
    const filasPag: FilaTabla[] = Array.isArray(porPago)
      ? porPago.map((p: any) => {
          const val = Number(p.value ?? p.cantidad ?? 0);
          const pct =
            p.porcentaje !== undefined
              ? Number(p.porcentaje)
              : totalPag > 0
              ? Math.round((val / totalPag) * 1000) / 10
              : 0;
          return {
            celdas: [p.name ?? p.nombre ?? "-", String(val), `${pct}%`],
            barraPct: pct,
          };
        })
      : [];

    if (filasEst.length > 0 && filasPag.length > 0) {
      const colW = (CONTENT_W - 6) / 2;
      const yInicio = b.y;

      const yFinIzq = b.dibujarTabla(
        [
          { header: "Estado de Póliza", width: 44, align: "left" },
          { header: "Cant.", width: 16, align: "right" },
          { header: "Part.", width: 28, align: "right" },
        ],
        filasEst,
        { startX: M, totalWidth: colW, yInicial: yInicio }
      );

      const yFinDer = b.dibujarTabla(
        [
          { header: "Medio de Pago", width: 44, align: "left" },
          { header: "Cant.", width: 16, align: "right" },
          { header: "Part.", width: 28, align: "right" },
        ],
        filasPag,
        { startX: M + colW + 6, totalWidth: colW, yInicial: yInicio }
      );

      b.y = Math.max(yFinIzq, yFinDer) + 6;
    } else if (filasEst.length > 0) {
      b.dibujarTabla(
        [
          { header: "Estado de Póliza", width: 112, align: "left" },
          { header: "Cantidad", width: 32, align: "right" },
          { header: "Participación", width: 38, align: "right" },
        ],
        filasEst
      );
    } else if (filasPag.length > 0) {
      b.dibujarTabla(
        [
          { header: "Medio de Pago", width: 112, align: "left" },
          { header: "Pólizas", width: 32, align: "right" },
          { header: "Participación", width: 38, align: "right" },
        ],
        filasPag
      );
    }
  }

  // 9. Pie de página y descarga
  const textoFirma = agenciaResuelta.firma
    ? `${agenciaNombre} · ${limpiarTextoPDF(agenciaResuelta.firma)}`
    : `${agenciaNombre} · Generado con AseguraSimple`;
  b.dibujarPiesDePagina(textoFirma);

  const slug = generarSlugPeriodo(data?.meta?.periodoLabel);
  pdf.save(`Informe_Ejecutivo_${slug}_${formatearFechaArchivo()}.pdf`);
}