"use client";

import { useState, useMemo } from "react";
import { Building2, Layers, ArrowUpDown } from "lucide-react";

interface FilaDesglose {
  name: string;
  value: number;
  porcentaje: number;
  vigentes: number;
  renovadas: number;
  vencidas: number;
  anuladas: number;
  siniestros: number;
}

interface TablasDesgloseProps {
  porCompania: FilaDesglose[];
  porTipo: FilaDesglose[];
}

type SortField = "name" | "value" | "vigentes" | "renovadas" | "perdidas" | "siniestros";

export default function TablasDesglose({ porCompania, porTipo }: TablasDesgloseProps) {
  const [tab, setTab] = useState<"companias" | "ramas">("companias");
  const [sortBy, setSortBy] = useState<SortField>("value");
  const [sortAsc, setSortAsc] = useState(false);

  const filas = tab === "companias" ? porCompania : porTipo;

  const filasOrdenadas = useMemo(() => {
    const copia = [...(filas || [])];
    copia.sort((a, b) => {
      let va: number | string = 0;
      let vb: number | string = 0;
      if (sortBy === "name") {
        va = a.name.toLowerCase();
        vb = b.name.toLowerCase();
      } else if (sortBy === "perdidas") {
        va = (a.vencidas || 0) + (a.anuladas || 0);
        vb = (b.vencidas || 0) + (b.anuladas || 0);
      } else {
        va = a[sortBy] || 0;
        vb = b[sortBy] || 0;
      }

      if (va < vb) return sortAsc ? -1 : 1;
      if (va > vb) return sortAsc ? 1 : -1;
      return 0;
    });
    return copia;
  }, [filas, sortBy, sortAsc]);

  const handleSort = (field: SortField) => {
    if (sortBy === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortBy(field);
      setSortAsc(field === "name");
    }
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm overflow-hidden transition-colors">
      <div className="p-5 md:p-6 border-b border-gray-100 dark:border-gray-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base md:text-lg font-bold text-gray-900 dark:text-white">
            Desglose Analítico de Cartera
          </h3>
          <p className="text-xs md:text-sm text-gray-500 dark:text-gray-400">
            Rendimiento, participación y siniestralidad por compañía o rama.
          </p>
        </div>

        <div className="flex bg-gray-100 dark:bg-gray-900/60 p-1 rounded-xl gap-1 w-full sm:w-auto">
          <button
            onClick={() => setTab("companias")}
            className={`flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all ${
              tab === "companias"
                ? "bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm"
                : "text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
            }`}
          >
            <Building2 size={14} /> Por Compañía ({porCompania?.length || 0})
          </button>
          <button
            onClick={() => setTab("ramas")}
            className={`flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all ${
              tab === "ramas"
                ? "bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm"
                : "text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
            }`}
          >
            <Layers size={14} /> Por Rama ({porTipo?.length || 0})
          </button>
        </div>
      </div>

      {filasOrdenadas.length === 0 ? (
        <div className="p-10 text-center text-sm text-gray-400 dark:text-gray-500">
          No hay registros para mostrar con los filtros aplicados.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="bg-gray-50/80 dark:bg-gray-900/40 text-gray-500 dark:text-gray-400 text-[11px] uppercase tracking-wider border-b border-gray-100 dark:border-gray-700">
                <th className="px-5 py-3.5 font-bold">
                  <button onClick={() => handleSort("name")} className="inline-flex items-center gap-1 hover:text-gray-900 dark:hover:text-white">
                    {tab === "companias" ? "Compañía" : "Rama"} <ArrowUpDown size={12} />
                  </button>
                </th>
                <th className="px-4 py-3.5 font-bold text-right">
                  <button onClick={() => handleSort("value")} className="inline-flex items-center gap-1 hover:text-gray-900 dark:hover:text-white">
                    Total <ArrowUpDown size={12} />
                  </button>
                </th>
                <th className="px-4 py-3.5 font-bold w-40">Participación</th>
                <th className="px-4 py-3.5 font-bold text-right">
                  <button onClick={() => handleSort("vigentes")} className="inline-flex items-center gap-1 hover:text-gray-900 dark:hover:text-white">
                    Vigentes <ArrowUpDown size={12} />
                  </button>
                </th>
                <th className="px-4 py-3.5 font-bold text-right">
                  <button onClick={() => handleSort("renovadas")} className="inline-flex items-center gap-1 hover:text-gray-900 dark:hover:text-white">
                    Renovadas <ArrowUpDown size={12} />
                  </button>
                </th>
                <th className="px-4 py-3.5 font-bold text-right">
                  <button onClick={() => handleSort("perdidas")} className="inline-flex items-center gap-1 hover:text-gray-900 dark:hover:text-white">
                    Venc. / Anul. <ArrowUpDown size={12} />
                  </button>
                </th>
                <th className="px-5 py-3.5 font-bold text-right">
                  <button onClick={() => handleSort("siniestros")} className="inline-flex items-center gap-1 hover:text-gray-900 dark:hover:text-white">
                    Siniestros <ArrowUpDown size={12} />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700/60 text-sm">
              {filasOrdenadas.map((fila, idx) => {
                const perdidas = (fila.vencidas || 0) + (fila.anuladas || 0);
                return (
                  <tr
                    key={`${fila.name}-${idx}`}
                    className="hover:bg-gray-50/70 dark:hover:bg-gray-700/30 transition-colors"
                  >
                    <td className="px-5 py-3.5 font-bold text-gray-900 dark:text-white">
                      {fila.name}
                    </td>
                    <td className="px-4 py-3.5 text-right font-black text-gray-900 dark:text-white">
                      {fila.value}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 rounded-full"
                            style={{ width: `${Math.min(fila.porcentaje, 100)}%` }}
                          />
                        </div>
                        <span className="text-xs font-bold text-gray-600 dark:text-gray-300 w-10 text-right">
                          {fila.porcentaje}%
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <span className="inline-block px-2 py-0.5 rounded-md text-xs font-bold bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300">
                        {fila.vigentes}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <span className="inline-block px-2 py-0.5 rounded-md text-xs font-bold bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300">
                        {fila.renovadas}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <span className="inline-block px-2 py-0.5 rounded-md text-xs font-bold bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-300">
                        {perdidas}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right font-semibold text-gray-700 dark:text-gray-300">
                      {fila.siniestros > 0 ? (
                        <span className="inline-block px-2 py-0.5 rounded-md text-xs font-bold bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300">
                          {fila.siniestros}
                        </span>
                      ) : (
                        <span className="text-gray-400">0</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}