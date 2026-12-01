import { apiFetch } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import {
  DatosAgenciaPDF,
  DatosProductorPDF,
  ImagenCargada,
  ParametrosExportacion,
} from "./types";

export const formatearFechaArchivo = () => {
  const hoy = new Date();
  const dd = String(hoy.getDate()).padStart(2, "0");
  const mm = String(hoy.getMonth() + 1).padStart(2, "0");
  const yyyy = hoy.getFullYear();
  return `${yyyy}-${mm}-${dd}`;
};

export const generarSlugPeriodo = (periodoLabel?: string) =>
  (periodoLabel || "Cartera")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "_");

export const valorNoVacio = (v?: string | null): string | undefined => {
  if (!v) return undefined;
  const limpio = String(v).trim();
  return limpio.length > 0 ? limpio : undefined;
};

// Conserva tildes y eñes (Latin-1), limpia emojis y guiones especiales que Helvetica no dibuja
export const limpiarTextoPDF = (valor: unknown): string => {
  if (valor === null || valor === undefined) return "-";
  return (
    String(valor)
      .replace(/[\u2014\u2013]/g, "-")
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, "")
      .replace(/\s+/g, " ")
      .trim() || "-"
  );
};

// Detecta el campo numérico aunque el backend cambie el nombre de la clave
export const extraerValorNumerico = (
  obj: Record<string, any>,
  clavesPreferidas: string[]
): number => {
  if (!obj || typeof obj !== "object") return 0;
  for (const k of clavesPreferidas) {
    const raw = obj[k];
    if (
      raw !== undefined &&
      raw !== null &&
      raw !== "" &&
      !Number.isNaN(Number(raw))
    ) {
      return Number(raw);
    }
  }
  for (const [k, v] of Object.entries(obj)) {
    if (
      typeof v === "number" &&
      !Number.isNaN(v) &&
      !/^(id|anio|year|mesNum|month|orden)$/i.test(k)
    ) {
      return v;
    }
  }
  return 0;
};

export const resolverProductorSync = (
  data: any,
  productor?: DatosProductorPDF | null
): DatosProductorPDF => {
  const userStore = useAuthStore.getState().user as any;
  return {
    nombre:
      valorNoVacio(productor?.nombre) ||
      valorNoVacio(data?.meta?.productor?.nombre) ||
      valorNoVacio(userStore?.nombre) ||
      valorNoVacio(data?.meta?.productorNombre),
    apellido:
      valorNoVacio(productor?.apellido) ||
      valorNoVacio(data?.meta?.productor?.apellido) ||
      valorNoVacio(userStore?.apellido),
    email:
      valorNoVacio(productor?.email) ||
      valorNoVacio(data?.meta?.productor?.email) ||
      valorNoVacio(userStore?.email),
    telefono:
      valorNoVacio(productor?.telefono) ||
      valorNoVacio(data?.meta?.productor?.telefono) ||
      valorNoVacio(userStore?.telefono),
    role:
      valorNoVacio(productor?.role) ||
      valorNoVacio(data?.meta?.productor?.role) ||
      valorNoVacio(userStore?.role),
    plan:
      valorNoVacio(productor?.plan) ||
      valorNoVacio(data?.meta?.productor?.plan) ||
      valorNoVacio(userStore?.plan),
  };
};

export const resolverAgenciaAsync = async (
  params: ParametrosExportacion
): Promise<DatosAgenciaPDF> => {
  const { data, agencia, nombreAgencia } = params;

  let resuelta: DatosAgenciaPDF = {
    nombre:
      valorNoVacio(agencia?.nombre) ||
      valorNoVacio(data?.meta?.agencia?.nombre) ||
      valorNoVacio(nombreAgencia) ||
      valorNoVacio(data?.meta?.agenciaNombre),
    cuit: valorNoVacio(agencia?.cuit) || valorNoVacio(data?.meta?.agencia?.cuit),
    email: valorNoVacio(agencia?.email) || valorNoVacio(data?.meta?.agencia?.email),
    telefono:
      valorNoVacio(agencia?.telefono) ||
      valorNoVacio(data?.meta?.agencia?.telefono),
    firma: valorNoVacio(agencia?.firma) || valorNoVacio(data?.meta?.agencia?.firma),
    logoUrl:
      valorNoVacio(agencia?.logoUrl) ||
      valorNoVacio(data?.meta?.agencia?.logoUrl),
  };

  if (!resuelta.cuit || !resuelta.email || !resuelta.telefono) {
    try {
      const res = await apiFetch("/api/agencia");
      if (res.ok) {
        const agApi = await res.json();
        if (agApi && typeof agApi === "object") {
          resuelta = {
            nombre: valorNoVacio(agApi.nombre) || resuelta.nombre,
            cuit: valorNoVacio(agApi.cuit) || resuelta.cuit,
            email: valorNoVacio(agApi.email) || resuelta.email,
            telefono: valorNoVacio(agApi.telefono) || resuelta.telefono,
            firma: valorNoVacio(agApi.firma) || resuelta.firma,
            logoUrl: valorNoVacio(agApi.logoUrl) || resuelta.logoUrl,
          };
        }
      }
    } catch {
      // Continuamos con los datos disponibles
    }
  }

  return resuelta;
};

export const cargarImagenComoDataUrl = async (
  url?: string | null
): Promise<ImagenCargada | null> => {
  if (!url) return null;
  try {
    const res = await fetch(url, { mode: "cors" });
    if (!res.ok) return null;
    const blob = await res.blob();
    if (!blob.type.startsWith("image/")) return null;

    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result || ""));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    if (!dataUrl.startsWith("data:image/")) return null;

    const dims = await new Promise<{ width: number; height: number }>(
      (resolve, reject) => {
        const img = new Image();
        img.onload = () =>
          resolve({ width: img.naturalWidth, height: img.naturalHeight });
        img.onerror = reject;
        img.src = dataUrl;
      }
    );

    return {
      dataUrl,
      ...dims,
      formato: dataUrl.includes("image/png") ? "PNG" : "JPEG",
    };
  } catch {
    return null;
  }
};

export const cargarLogoAseguraSimple = async (): Promise<ImagenCargada | null> => {
  const rutas = [
    "/EscudoAseguraSimple.png",
    "/images/EscudoAseguraSimple.png",
    "/img/EscudoAseguraSimple.png",
    "/logo.png",
  ];
  for (const ruta of rutas) {
    const img = await cargarImagenComoDataUrl(ruta);
    if (img) return img;
  }
  return null;
};