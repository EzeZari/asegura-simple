export interface DatosAgenciaPDF {
  nombre?: string;
  cuit?: string | null;
  email?: string | null;
  telefono?: string | null;
  firma?: string | null;
  logoUrl?: string | null;
}

export interface DatosProductorPDF {
  nombre?: string;
  apellido?: string;
  email?: string;
  telefono?: string;
  role?: string;
  plan?: string;
}

export interface ParametrosExportacion {
  data: any;
  filtrosTexto?: string;
  elementId?: string;
  graficosElementId?: string;
  nombreAgencia?: string;
  agencia?: DatosAgenciaPDF | null;
  productor?: DatosProductorPDF | null;
}

export interface ImagenCargada {
  dataUrl: string;
  width: number;
  height: number;
  formato: "PNG" | "JPEG";
}

export interface ColumnaTabla {
  header: string;
  width: number;
  align?: "left" | "right" | "center";
}

export interface FilaTabla {
  celdas: string[];
  esTotal?: boolean;
  barraPct?: number;
}