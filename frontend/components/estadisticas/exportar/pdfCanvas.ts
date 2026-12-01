import type { jsPDF } from "jspdf";
import { ColumnaTabla, FilaTabla, ImagenCargada } from "./types";
import { limpiarTextoPDF } from "./helpers";

export const PDF_COLORS = {
  emeraldDark: [6, 78, 59] as [number, number, number],
  emerald: [5, 150, 105] as [number, number, number],
  emeraldLight: [16, 185, 129] as [number, number, number],
  emeraldSoft: [236, 253, 245] as [number, number, number],
  emeraldBorder: [167, 243, 208] as [number, number, number],
  slate900: [15, 23, 42] as [number, number, number],
  slate700: [51, 65, 85] as [number, number, number],
  slate500: [100, 116, 139] as [number, number, number],
  slate200: [226, 232, 240] as [number, number, number],
  slate100: [241, 245, 249] as [number, number, number],
  slate50: [248, 250, 252] as [number, number, number],
  white: [255, 255, 255] as [number, number, number],
  blue: [37, 99, 235] as [number, number, number],
  blueSoft: [239, 246, 255] as [number, number, number],
  violet: [124, 58, 237] as [number, number, number],
  violetSoft: [245, 243, 255] as [number, number, number],
  amber: [217, 119, 6] as [number, number, number],
  amberSoft: [255, 251, 235] as [number, number, number],
  red: [220, 38, 38] as [number, number, number],
  redSoft: [254, 242, 242] as [number, number, number],
};

interface BuilderConfig {
  agenciaNombre: string;
  fechaEmision: string;
  logoEscudo: ImagenCargada | null;
}

export class PdfBuilder {
  public readonly pdf: jsPDF;
  public readonly PAGE_W = 210;
  public readonly PAGE_H = 297;
  public readonly M = 14;
  public readonly CONTENT_W = 182;
  public readonly MAX_Y = 279;
  public y = 0;

  private readonly agenciaNombre: string;
  private readonly fechaEmision: string;
  private readonly logoEscudo: ImagenCargada | null;

  constructor(pdf: jsPDF, config: BuilderConfig) {
    this.pdf = pdf;
    this.agenciaNombre = config.agenciaNombre;
    this.fechaEmision = config.fechaEmision;
    this.logoEscudo = config.logoEscudo;
  }

  public dibujarImagenContenida(
    img: ImagenCargada,
    x: number,
    yPos: number,
    boxW: number,
    boxH: number,
    pad = 1.5
  ) {
    const innerW = boxW - pad * 2;
    const innerH = boxH - pad * 2;
    const ratio = img.width / Math.max(img.height, 1);
    let drawW = innerW;
    let drawH = innerW / ratio;
    if (drawH > innerH) {
      drawH = innerH;
      drawW = innerH * ratio;
    }
    this.pdf.addImage(
      img.dataUrl,
      img.formato,
      x + (boxW - drawW) / 2,
      yPos + (boxH - drawH) / 2,
      drawW,
      drawH
    );
  }

  public dibujarLogoHeader(x: number, yPos: number, size: number) {
    this.pdf.setFillColor(...PDF_COLORS.white);
    this.pdf.roundedRect(x, yPos, size, size, size * 0.22, size * 0.22, "F");

    if (this.logoEscudo) {
      this.dibujarImagenContenida(
        this.logoEscudo,
        x,
        yPos,
        size,
        size,
        size * 0.12
      );
    } else {
      const pad = size * 0.2;
      const sx = x + pad;
      const sy = yPos + pad;
      const sw = size - pad * 2;
      const sh = size - pad * 2;
      this.pdf.setFillColor(...PDF_COLORS.emerald);
      this.pdf.roundedRect(sx, sy, sw, sh * 0.7, sw * 0.16, sw * 0.16, "F");
      this.pdf.triangle(
        sx + sw * 0.05,
        sy + sh * 0.56,
        sx + sw * 0.95,
        sy + sh * 0.56,
        sx + sw * 0.5,
        sy + sh,
        "F"
      );
    }
  }

  public dibujarHeaderPrincipal(horaEmision: string, periodoLabel: string) {
    const HEADER_H = 33;
    this.pdf.setFillColor(...PDF_COLORS.emeraldDark);
    this.pdf.rect(0, 0, this.PAGE_W, HEADER_H, "F");

    this.pdf.setFillColor(...PDF_COLORS.emeraldLight);
    this.pdf.rect(0, HEADER_H, this.PAGE_W, 1.6, "F");

    this.dibujarLogoHeader(this.M, 8, 17);

    this.pdf.setFont("helvetica", "bold");
    this.pdf.setFontSize(17);
    this.pdf.setTextColor(...PDF_COLORS.white);
    this.pdf.text("AseguraSimple", this.M + 20.5, 15.6);

    this.pdf.setFont("helvetica", "normal");
    this.pdf.setFontSize(8.2);
    this.pdf.setTextColor(167, 243, 208);
    this.pdf.text("Sistema Integral para Productores de Seguros", this.M + 20.5, 21.3);

    this.pdf.setFont("helvetica", "bold");
    this.pdf.setFontSize(11);
    this.pdf.setTextColor(...PDF_COLORS.white);
    this.pdf.text("INFORME EJECUTIVO DE CARTERA", this.PAGE_W - this.M, 13.2, {
      align: "right",
    });

    this.pdf.setFont("helvetica", "normal");
    this.pdf.setFontSize(8);
    this.pdf.setTextColor(209, 250, 229);
    this.pdf.text(
      `Emisión: ${this.fechaEmision} · ${horaEmision} hs`,
      this.PAGE_W - this.M,
      19.2,
      { align: "right" }
    );
    this.pdf.text(
      `Período: ${limpiarTextoPDF(periodoLabel)}`,
      this.PAGE_W - this.M,
      24.2,
      { align: "right" }
    );

    this.y = HEADER_H + 7.5;
  }

  public dibujarHeaderSecundario() {
    this.pdf.setFillColor(...PDF_COLORS.slate50);
    this.pdf.rect(0, 0, this.PAGE_W, 15, "F");
    this.pdf.setDrawColor(...PDF_COLORS.slate200);
    this.pdf.setLineWidth(0.3);
    this.pdf.line(0, 15, this.PAGE_W, 15);

    this.dibujarLogoHeader(this.M, 3, 9);

    this.pdf.setFont("helvetica", "bold");
    this.pdf.setFontSize(9);
    this.pdf.setTextColor(...PDF_COLORS.emeraldDark);
    this.pdf.text("AseguraSimple", this.M + 11, 7.6);

    this.pdf.setFont("helvetica", "normal");
    this.pdf.setFontSize(7.5);
    this.pdf.setTextColor(...PDF_COLORS.slate500);
    this.pdf.text(
      `Informe Ejecutivo de Cartera  |  ${this.agenciaNombre}`,
      this.M + 11,
      11.7
    );

    this.pdf.text(`Emitido: ${this.fechaEmision}`, this.PAGE_W - this.M, 9.5, {
      align: "right",
    });
    this.y = 21.5;
  }

  public nuevaPagina() {
    this.pdf.addPage();
    this.dibujarHeaderSecundario();
  }

  public asegurarEspacio(altoRequerido: number) {
    if (this.y + altoRequerido > this.MAX_Y) {
      this.nuevaPagina();
    }
  }

  public dibujarTituloSeccion(
    numero: string,
    titulo: string,
    subtitulo?: string,
    altoMinimoContenido = 24
  ) {
    const altoTitulo = subtitulo ? 14 : 10;
    this.asegurarEspacio(altoTitulo + altoMinimoContenido);

    this.pdf.setFillColor(...PDF_COLORS.emerald);
    this.pdf.roundedRect(this.M, this.y, 7.5, 5.4, 1.4, 1.4, "F");
    this.pdf.setFont("helvetica", "bold");
    this.pdf.setFontSize(7.5);
    this.pdf.setTextColor(...PDF_COLORS.white);
    this.pdf.text(numero, this.M + 3.75, this.y + 3.8, { align: "center" });

    this.pdf.setFont("helvetica", "bold");
    this.pdf.setFontSize(11);
    this.pdf.setTextColor(...PDF_COLORS.slate900);
    this.pdf.text(limpiarTextoPDF(titulo), this.M + 10, this.y + 4.1);

    this.pdf.setDrawColor(...PDF_COLORS.slate200);
    this.pdf.setLineWidth(0.35);
    this.pdf.line(this.M, this.y + 7, this.PAGE_W - this.M, this.y + 7);

    if (subtitulo) {
      this.pdf.setFont("helvetica", "normal");
      this.pdf.setFontSize(7.8);
      this.pdf.setTextColor(...PDF_COLORS.slate500);
      this.pdf.text(limpiarTextoPDF(subtitulo), this.M, this.y + 11.2);
      this.y += 14;
    } else {
      this.y += 10;
    }
  }

  public dibujarTabla(
    columnas: ColumnaTabla[],
    filas: FilaTabla[],
    opts?: { startX?: number; totalWidth?: number; yInicial?: number }
  ): number {
    if (!filas.length) return this.y;

    const startX = opts?.startX ?? this.M;
    const totalWidth = opts?.totalWidth ?? this.CONTENT_W;
    const modoColumna = opts?.startX !== undefined;
    const headerH = 7.2;
    const rowH = 6.5;

    const dibujarCabecera = (yCab: number) => {
      this.pdf.setFillColor(...PDF_COLORS.slate900);
      this.pdf.roundedRect(startX, yCab, totalWidth, headerH, 1.4, 1.4, "F");
      this.pdf.setFont("helvetica", "bold");
      this.pdf.setFontSize(7.2);
      this.pdf.setTextColor(...PDF_COLORS.white);

      let cx = startX;
      columnas.forEach((col) => {
        const align = col.align || "left";
        const tx =
          align === "right"
            ? cx + col.width - 2.2
            : align === "center"
            ? cx + col.width / 2
            : cx + 2.2;
        this.pdf.text(limpiarTextoPDF(col.header).toUpperCase(), tx, yCab + 4.8, {
          align,
        });
        cx += col.width;
      });
      return yCab + headerH + 0.5;
    };

    if (!modoColumna) {
      this.asegurarEspacio(headerH + rowH * 2);
    }

    let curY = dibujarCabecera(opts?.yInicial ?? this.y);

    filas.forEach((fila, idx) => {
      if (!modoColumna && curY + rowH > this.MAX_Y) {
        this.nuevaPagina();
        curY = dibujarCabecera(this.y);
      }

      if (fila.esTotal) {
        this.pdf.setFillColor(...PDF_COLORS.emeraldSoft);
        this.pdf.rect(startX, curY, totalWidth, rowH, "F");
        this.pdf.setDrawColor(...PDF_COLORS.emeraldBorder);
        this.pdf.setLineWidth(0.35);
        this.pdf.line(startX, curY, startX + totalWidth, curY);
        this.pdf.line(startX, curY + rowH, startX + totalWidth, curY + rowH);
      } else {
        this.pdf.setFillColor(
          ...(idx % 2 === 0 ? PDF_COLORS.white : PDF_COLORS.slate50)
        );
        this.pdf.rect(startX, curY, totalWidth, rowH, "F");
        this.pdf.setDrawColor(...PDF_COLORS.slate200);
        this.pdf.setLineWidth(0.2);
        this.pdf.line(startX, curY + rowH, startX + totalWidth, curY + rowH);
      }

      this.pdf.setFont("helvetica", fila.esTotal ? "bold" : "normal");
      this.pdf.setFontSize(7.8);
      this.pdf.setTextColor(
        ...(fila.esTotal ? PDF_COLORS.emeraldDark : PDF_COLORS.slate700)
      );

      let cx = startX;
      columnas.forEach((col, cIdx) => {
        const texto = limpiarTextoPDF(fila.celdas[cIdx] ?? "-");
        const align = col.align || "left";
        const mostrarBarra =
          cIdx === columnas.length - 1 &&
          typeof fila.barraPct === "number" &&
          !fila.esTotal &&
          col.width >= 26;

        const maxTextoW = mostrarBarra ? col.width - 17 : col.width - 4.4;
        let textoAjustado = texto;
        while (
          this.pdf.getTextWidth(textoAjustado) > maxTextoW &&
          textoAjustado.length > 3
        ) {
          textoAjustado = textoAjustado.slice(0, -2) + "...";
        }

        const tx =
          align === "right"
            ? cx + col.width - 2.2
            : align === "center"
            ? cx + col.width / 2
            : cx + 2.2;

        if (mostrarBarra) {
          const barW = 12;
          const barX = cx + 2;
          const barY = curY + 2.3;
          this.pdf.setFillColor(...PDF_COLORS.slate200);
          this.pdf.roundedRect(barX, barY, barW, 1.9, 0.7, 0.7, "F");
          const fillW = Math.max(
            0,
            Math.min(barW, (barW * (fila.barraPct || 0)) / 100)
          );
          if (fillW > 0.3) {
            this.pdf.setFillColor(...PDF_COLORS.emerald);
            this.pdf.roundedRect(barX, barY, fillW, 1.9, 0.7, 0.7, "F");
          }
          this.pdf.text(textoAjustado, cx + col.width - 2.2, curY + 4.5, {
            align: "right",
          });
        } else {
          this.pdf.text(textoAjustado, tx, curY + 4.5, { align });
        }

        cx += col.width;
      });

      curY += rowH;
    });

    if (!modoColumna) {
      this.y = curY + 5;
    }
    return curY;
  }

  public dibujarGraficoBarras(
    tituloCard: string,
    subtituloCard: string,
    items: Array<{ label: string; value: number }>,
    x: number,
    yTop: number,
    w: number,
    h: number,
    colorBarra: [number, number, number],
    destacarPico = false
  ) {
    this.pdf.setFillColor(...PDF_COLORS.white);
    this.pdf.setDrawColor(...PDF_COLORS.slate200);
    this.pdf.setLineWidth(0.35);
    this.pdf.roundedRect(x, yTop, w, h, 2.2, 2.2, "FD");

    this.pdf.setFont("helvetica", "bold");
    this.pdf.setFontSize(8.8);
    this.pdf.setTextColor(...PDF_COLORS.slate900);
    this.pdf.text(limpiarTextoPDF(tituloCard), x + 4, yTop + 6);

    this.pdf.setFont("helvetica", "normal");
    this.pdf.setFontSize(7.2);
    this.pdf.setTextColor(...PDF_COLORS.slate500);
    this.pdf.text(limpiarTextoPDF(subtituloCard), x + 4, yTop + 10);

    if (!items.length) {
      this.pdf.setFontSize(8);
      this.pdf.text("Sin datos en el período", x + w / 2, yTop + h / 2 + 4, {
        align: "center",
      });
      return;
    }

    const chartX = x + 6;
    const chartW = w - 12;
    const chartTop = yTop + 17;
    const chartBottom = yTop + h - 10;
    const chartH = chartBottom - chartTop;
    const maxVal = Math.max(...items.map((i) => i.value), 1);

    this.pdf.setDrawColor(...PDF_COLORS.slate100);
    this.pdf.setLineWidth(0.25);
    for (let step = 0; step <= 3; step++) {
      const ly = chartBottom - (chartH * step) / 3;
      this.pdf.line(chartX, ly, chartX + chartW, ly);
    }

    this.pdf.setDrawColor(...PDF_COLORS.slate200);
    this.pdf.setLineWidth(0.35);
    this.pdf.line(chartX, chartBottom, chartX + chartW, chartBottom);

    const slotW = chartW / items.length;
    const barW = Math.min(slotW * 0.56, 13);

    items.forEach((item, idx) => {
      const cx = chartX + idx * slotW + slotW / 2;
      const barH =
        item.value > 0 ? Math.max((item.value / maxVal) * chartH, 1.5) : 0.6;
      const barY = chartBottom - barH;
      const esPico = destacarPico && item.value === maxVal && maxVal > 0;

      if (item.value > 0) {
        this.pdf.setFillColor(...(esPico ? PDF_COLORS.amber : colorBarra));
        this.pdf.roundedRect(cx - barW / 2, barY, barW, barH, 1, 1, "F");
      } else {
        this.pdf.setFillColor(...PDF_COLORS.slate200);
        this.pdf.rect(cx - barW / 2, chartBottom - 0.7, barW, 0.7, "F");
      }

      this.pdf.setFont("helvetica", "bold");
      this.pdf.setFontSize(7);
      this.pdf.setTextColor(...(esPico ? PDF_COLORS.amber : PDF_COLORS.slate700));
      this.pdf.text(String(item.value), cx, barY - 1.6, { align: "center" });

      this.pdf.setFont("helvetica", "normal");
      this.pdf.setFontSize(items.length > 8 ? 6.1 : 6.6);
      this.pdf.setTextColor(...PDF_COLORS.slate500);
      this.pdf.text(limpiarTextoPDF(item.label).slice(0, 7), cx, chartBottom + 4.5, {
        align: "center",
      });
    });
  }

  public dibujarPiesDePagina(textoFirma: string) {
    const totalPaginas = this.pdf.getNumberOfPages();
    for (let p = 1; p <= totalPaginas; p++) {
      this.pdf.setPage(p);
      this.pdf.setDrawColor(...PDF_COLORS.slate200);
      this.pdf.setLineWidth(0.3);
      this.pdf.line(this.M, this.PAGE_H - 13, this.PAGE_W - this.M, this.PAGE_H - 13);

      this.pdf.setFont("helvetica", "normal");
      this.pdf.setFontSize(7.5);
      this.pdf.setTextColor(...PDF_COLORS.slate500);
      this.pdf.text(textoFirma.slice(0, 85), this.M, this.PAGE_H - 8.2);

      this.pdf.setFont("helvetica", "bold");
      this.pdf.setTextColor(...PDF_COLORS.slate700);
      this.pdf.text(
        `Página ${p} de ${totalPaginas}`,
        this.PAGE_W - this.M,
        this.PAGE_H - 8.2,
        { align: "right" }
      );
    }
  }
}