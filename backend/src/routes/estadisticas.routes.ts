import { Router } from 'express';
import { prisma } from '../config/db';
import { verificarToken } from '../middlewares/auth.middleware';

const router = Router();

const obtenerProductorId = async (userId: number): Promise<number> => {
  const usuarioActual = await prisma.user.findUnique({ where: { id: userId } });
  const idAgencia = usuarioActual?.jefeId ? usuarioActual.jefeId : userId;

  let productor = await prisma.productor.findUnique({ where: { userId: idAgencia } });

  if (!productor) {
    const userDueno =
      idAgencia === userId
        ? usuarioActual
        : await prisma.user.findUnique({ where: { id: idAgencia } });
    const userEmail = userDueno?.email || `user${idAgencia}@asegurasimple.com`;

    productor = await prisma.productor.findUnique({ where: { email: userEmail } });

    if (productor) {
      productor = await prisma.productor.update({
        where: { id: productor.id },
        data: { userId: idAgencia },
      });
    } else {
      productor = await prisma.productor.create({
        data: {
          nombre: userDueno?.nombre || 'Productor',
          apellido: '',
          email: userEmail,
          usuario: userEmail,
          contrasenaHash: '',
          userId: idAgencia,
        },
      });
    }
  }
  return productor.id;
};

const MESES_CORTOS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

const normalizarEstadoPoliza = (estado: string, fechaVencimiento: Date, hoy: Date): string => {
  const est = (estado || '').trim();
  const estUpper = est.toUpperCase();

  if (estUpper === 'ANULADA') return 'Anulada';
  if (estUpper === 'RENOVADA') return 'Renovada';
  if (new Date(fechaVencimiento) < hoy) return 'Vencida';
  if (estUpper === 'ACTIVA' || estUpper === 'VIGENTE') return 'Vigente';
  return est || 'Pendiente';
};

const clasificarFormaPago = (formaPago?: string | null): { label: string; tipo: 'automatico' | 'manual' | 'sin_dato' } => {
  const raw = (formaPago || '').trim();
  if (!raw) return { label: 'Sin especificar', tipo: 'sin_dato' };

  const lower = raw.toLowerCase();
  if (
    lower.includes('tarjeta') ||
    lower.includes('débito') ||
    lower.includes('debito') ||
    lower.includes('crédito') ||
    lower.includes('credito') ||
    lower.includes('cbu') ||
    lower.includes('automático') ||
    lower.includes('automatico')
  ) {
    return { label: raw, tipo: 'automatico' };
  }
  return { label: raw, tipo: 'manual' };
};

const extraerCuotas = (estadoCuotas: any): Array<{ pagado: boolean; fechaVencimiento?: string }> => {
  if (!estadoCuotas) return [];
  try {
    const parsed = typeof estadoCuotas === 'string' ? JSON.parse(estadoCuotas) : estadoCuotas;
    if (!Array.isArray(parsed)) return [];
    return parsed.map((c: any) => ({
      pagado: Boolean(c?.pagado || String(c?.estado || '').toLowerCase() === 'pagada'),
      fechaVencimiento: c?.fechaVencimiento,
    }));
  } catch {
    return [];
  }
};

// =======================================================
// RUTA: ESTADÍSTICAS EJECUTIVAS BI CON FILTROS CRUZADOS
// =======================================================
router.get('/graficos', verificarToken, async (req, res) => {
  try {
    const userId = req.userId;
    const {
      periodo = 'historico',
      inicio,
      fin,
      companiaId,
      tipoPoliza,
    } = req.query;

    if (!userId) return res.status(401).json({ error: 'Usuario no autenticado.' });

    const productorId = await obtenerProductorId(userId);

    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);

    let fechaInicioActual = new Date(0);
    let fechaFinActual = new Date();
    fechaFinActual.setHours(23, 59, 59, 999);
    let fechaInicioAnterior = new Date(0);
    let fechaFinAnterior = new Date();
    let periodoLabel = 'Histórico completo';

    if (periodo === 'mes') {
      fechaInicioActual = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
      fechaFinActual = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0, 23, 59, 59, 999);
      fechaInicioAnterior = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
      fechaFinAnterior = new Date(hoy.getFullYear(), hoy.getMonth(), 0, 23, 59, 59, 999);
      periodoLabel = `${MESES_CORTOS[hoy.getMonth()]} ${hoy.getFullYear()}`;
    } else if (periodo === 'trimestre') {
      fechaInicioActual = new Date(hoy);
      fechaInicioActual.setMonth(hoy.getMonth() - 3);
      fechaInicioAnterior = new Date(hoy);
      fechaInicioAnterior.setMonth(hoy.getMonth() - 6);
      fechaFinAnterior = new Date(fechaInicioActual.getTime() - 1);
      periodoLabel = 'Últimos 3 meses';
    } else if (periodo === 'anio') {
      fechaInicioActual = new Date(hoy.getFullYear(), 0, 1);
      fechaFinActual = new Date(hoy.getFullYear(), 11, 31, 23, 59, 59, 999);
      fechaInicioAnterior = new Date(hoy.getFullYear() - 1, 0, 1);
      fechaFinAnterior = new Date(hoy.getFullYear() - 1, 11, 31, 23, 59, 59, 999);
      periodoLabel = `Año ${hoy.getFullYear()}`;
    } else if (periodo === 'personalizado' && inicio && fin) {
      fechaInicioActual = new Date(`${String(inicio).split('T')[0]}T00:00:00`);
      fechaFinActual = new Date(`${String(fin).split('T')[0]}T23:59:59.999`);
      const diffTime = Math.max(fechaFinActual.getTime() - fechaInicioActual.getTime(), 86400000);
      fechaFinAnterior = new Date(fechaInicioActual.getTime() - 1);
      fechaInicioAnterior = new Date(fechaFinAnterior.getTime() - diffTime);
      periodoLabel = `${String(inicio)} al ${String(fin)}`;
    }

    const companiaIdNum = companiaId && companiaId !== 'TODAS' ? Number(companiaId) : null;
    const ramaFiltro = tipoPoliza && tipoPoliza !== 'TODAS' ? String(tipoPoliza) : null;

    // Traemos todo lo necesario en un único lote optimizado
    const [productorInfo, todasPolizas, todosAsegurados, todasCompanias, todosSiniestros] =
      await Promise.all([
        prisma.productor.findUnique({
          where: { id: productorId },
          select: {
            nombre: true,
            apellido: true,
            agencia: { select: { nombre: true, cuit: true, email: true, telefono: true } },
          },
        }),
        prisma.poliza.findMany({
          where: { asegurado: { productorId } },
          select: {
            id: true,
            tipoPoliza: true,
            fechaInicio: true,
            fechaVencimiento: true,
            estado: true,
            formaPago: true,
            tieneRefacturacion: true,
            estadoCuotas: true,
            aseguradoId: true,
            companiaId: true,
            compania: { select: { id: true, nombre: true } },
            asegurado: { select: { id: true, tipo: true } },
            _count: { select: { siniestros: true } },
          },
        }),
        prisma.asegurado.findMany({
          where: { productorId, activo: true },
          select: { id: true, tipo: true, fechaRegistro: true },
        }),
        prisma.compania.findMany({
          where: { productorId },
          select: { id: true, nombre: true },
          orderBy: { nombre: 'asc' },
        }),
        prisma.siniestro.findMany({
          where: { poliza: { asegurado: { productorId } } },
          select: {
            id: true,
            estadoSiniestro: true,
            fechaCreacion: true,
            fechaCierre: true,
            polizaId: true,
            poliza: { select: { companiaId: true, tipoPoliza: true } },
          },
        }),
      ]);

    // Listas disponibles para los selectores de filtros cruzados
    const ramasDisponibles = Array.from(
      new Set(todasPolizas.map((p) => p.tipoPoliza).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b));

    // 1. Aplicamos filtros de Compañía y Rama (base para tendencias 12M y radar futuro)
    const polizasSegmento = todasPolizas.filter((p) => {
      if (companiaIdNum && p.companiaId !== companiaIdNum) return false;
      if (ramaFiltro && p.tipoPoliza !== ramaFiltro) return false;
      return true;
    });

    const siniestrosSegmento = todosSiniestros.filter((s) => {
      if (companiaIdNum && s.poliza.companiaId !== companiaIdNum) return false;
      if (ramaFiltro && s.poliza.tipoPoliza !== ramaFiltro) return false;
      return true;
    });

    // 2. Aplicamos filtro de Período (actual vs anterior)
    const enPeriodo = (fecha: Date, desde: Date, hasta: Date) =>
      fecha.getTime() >= desde.getTime() && fecha.getTime() <= hasta.getTime();

    const polizasActuales =
      periodo === 'historico'
        ? polizasSegmento
        : polizasSegmento.filter((p) => enPeriodo(new Date(p.fechaInicio), fechaInicioActual, fechaFinActual));

    const polizasAnteriores =
      periodo === 'historico'
        ? []
        : polizasSegmento.filter((p) => enPeriodo(new Date(p.fechaInicio), fechaInicioAnterior, fechaFinAnterior));

    // 3. Conteo de Estados (sobre período seleccionado) y Cartera Vigente global del segmento
    const conteoEstados: Record<string, number> = {};
    polizasActuales.forEach((p) => {
      const est = normalizarEstadoPoliza(p.estado, p.fechaVencimiento, hoy);
      conteoEstados[est] = (conteoEstados[est] || 0) + 1;
    });

    const ordenEstados = ['Vigente', 'Renovada', 'Pendiente', 'Vencida', 'Anulada'];
    const porEstado = Object.entries(conteoEstados)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => {
        const ia = ordenEstados.indexOf(a.name);
        const ib = ordenEstados.indexOf(b.name);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      });

    // Estados sobre toda la cartera del segmento (para retención, cross-selling y cobranzas reales)
    let vigentesSegmento = 0;
    let renovadasSegmento = 0;
    let vencidasSegmento = 0;
    let anuladasSegmento = 0;
    const polizasActivasPorCliente = new Map<number, number>();
    const clientesTipoActivo = new Map<number, string>();

    let cuotasPagadas = 0;
    let cuotasVencidasImpagas = 0;
    let cuotasPorVencer = 0;

    polizasSegmento.forEach((p) => {
      const est = normalizarEstadoPoliza(p.estado, p.fechaVencimiento, hoy);
      if (est === 'Vigente') {
        vigentesSegmento++;
        polizasActivasPorCliente.set(p.aseguradoId, (polizasActivasPorCliente.get(p.aseguradoId) || 0) + 1);
        clientesTipoActivo.set(p.aseguradoId, p.asegurado?.tipo || 'Individuo');

        if (p.tieneRefacturacion) {
          const cuotas = extraerCuotas(p.estadoCuotas);
          cuotas.forEach((c) => {
            if (c.pagado) {
              cuotasPagadas++;
            } else if (c.fechaVencimiento && new Date(c.fechaVencimiento) < hoy) {
              cuotasVencidasImpagas++;
            } else {
              cuotasPorVencer++;
            }
          });
        }
      } else if (est === 'Renovada') {
        renovadasSegmento++;
      } else if (est === 'Vencida') {
        vencidasSegmento++;
      } else if (est === 'Anulada') {
        anuladasSegmento++;
      }
    });

    // 4. Desglose por Compañía (ordenado de mayor a menor)
    const companiaMap = new Map<
      number,
      { id: number; name: string; value: number; vigentes: number; renovadas: number; vencidas: number; anuladas: number; siniestros: number }
    >();

    polizasActuales.forEach((p) => {
      const est = normalizarEstadoPoliza(p.estado, p.fechaVencimiento, hoy);
      const cid = p.companiaId;
      if (!companiaMap.has(cid)) {
        companiaMap.set(cid, {
          id: cid,
          name: p.compania?.nombre || 'Sin compañía',
          value: 0,
          vigentes: 0,
          renovadas: 0,
          vencidas: 0,
          anuladas: 0,
          siniestros: 0,
        });
      }
      const item = companiaMap.get(cid)!;
      item.value++;
      if (est === 'Vigente') item.vigentes++;
      else if (est === 'Renovada') item.renovadas++;
      else if (est === 'Vencida') item.vencidas++;
      else if (est === 'Anulada') item.anuladas++;
      item.siniestros += p._count.siniestros;
    });

    const totalActual = polizasActuales.length;
    const porCompania = Array.from(companiaMap.values())
      .sort((a, b) => b.value - a.value)
      .map((c) => ({
        ...c,
        porcentaje: totalActual > 0 ? Number(((c.value / totalActual) * 100).toFixed(1)) : 0,
      }));

    // 5. Desglose por Rama / Tipo de Póliza (ordenado de mayor a menor)
    const ramaMap = new Map<
      string,
      { name: string; value: number; vigentes: number; renovadas: number; vencidas: number; anuladas: number; siniestros: number }
    >();

    polizasActuales.forEach((p) => {
      const est = normalizarEstadoPoliza(p.estado, p.fechaVencimiento, hoy);
      const rama = p.tipoPoliza || 'Sin rama';
      if (!ramaMap.has(rama)) {
        ramaMap.set(rama, {
          name: rama,
          value: 0,
          vigentes: 0,
          renovadas: 0,
          vencidas: 0,
          anuladas: 0,
          siniestros: 0,
        });
      }
      const item = ramaMap.get(rama)!;
      item.value++;
      if (est === 'Vigente') item.vigentes++;
      else if (est === 'Renovada') item.renovadas++;
      else if (est === 'Vencida') item.vencidas++;
      else if (est === 'Anulada') item.anuladas++;
      item.siniestros += p._count.siniestros;
    });

    const porTipo = Array.from(ramaMap.values())
      .sort((a, b) => b.value - a.value)
      .map((r) => ({
        ...r,
        porcentaje: totalActual > 0 ? Number(((r.value / totalActual) * 100).toFixed(1)) : 0,
      }));

    // 6. Distribución por Forma de Pago (sobre el período seleccionado)
    const pagoMap = new Map<string, { name: string; value: number; tipo: 'automatico' | 'manual' | 'sin_dato' }>();
    let totalCobroAutomatico = 0;
    let totalConFormaPago = 0;

    polizasActuales.forEach((p) => {
      const info = clasificarFormaPago(p.formaPago);
      if (info.tipo !== 'sin_dato') {
        totalConFormaPago++;
        if (info.tipo === 'automatico') totalCobroAutomatico++;
      }
      if (!pagoMap.has(info.label)) {
        pagoMap.set(info.label, { name: info.label, value: 0, tipo: info.tipo });
      }
      pagoMap.get(info.label)!.value++;
    });

    const porFormaPago = Array.from(pagoMap.values())
      .sort((a, b) => b.value - a.value)
      .map((fp) => ({
        ...fp,
        porcentaje: totalActual > 0 ? Number(((fp.value / totalActual) * 100).toFixed(1)) : 0,
      }));

    // 7. Distribución de Clientes (Individuos vs Empresas)
    const tipoClienteMap: Record<string, number> = {};
    todosAsegurados.forEach((a) => {
      const t = a.tipo || 'Individuo';
      tipoClienteMap[t] = (tipoClienteMap[t] || 0) + 1;
    });
    const porTipoCliente = Object.entries(tipoClienteMap).map(([name, value]) => ({ name, value }));

    // 8. Evolución Mensual (últimos 12 meses: Altas vs Vencimientos)
    const evolucionMensual: Array<{ mes: string; mesKey: string; altas: number; vencimientos: number; neto: number }> = [];
    const evolucionIndex = new Map<string, number>();

    for (let i = 11; i >= 0; i--) {
      const d = new Date(hoy.getFullYear(), hoy.getMonth() - i, 1);
      const mesKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = `${MESES_CORTOS[d.getMonth()]} ${String(d.getFullYear()).slice(-2)}`;
      evolucionIndex.set(mesKey, evolucionMensual.length);
      evolucionMensual.push({ mes: label, mesKey, altas: 0, vencimientos: 0, neto: 0 });
    }

    polizasSegmento.forEach((p) => {
      const fi = new Date(p.fechaInicio);
      const keyInicio = `${fi.getFullYear()}-${String(fi.getMonth() + 1).padStart(2, '0')}`;
      if (evolucionIndex.has(keyInicio)) {
        evolucionMensual[evolucionIndex.get(keyInicio)!].altas++;
      }

      const fv = new Date(p.fechaVencimiento);
      const keyVenc = `${fv.getFullYear()}-${String(fv.getMonth() + 1).padStart(2, '0')}`;
      if (evolucionIndex.has(keyVenc) && p.estado !== 'Anulada') {
        evolucionMensual[evolucionIndex.get(keyVenc)!].vencimientos++;
      }
    });

    evolucionMensual.forEach((m) => {
      m.neto = m.altas - m.vencimientos;
    });

    // 9. Radar de Próximos Vencimientos (próximos 6 meses + buckets 30/60/90 días)
    const proximosVencimientos: Array<{ mes: string; mesKey: string; cantidad: number }> = [];
    const radarIndex = new Map<string, number>();

    for (let i = 0; i < 6; i++) {
      const d = new Date(hoy.getFullYear(), hoy.getMonth() + i, 1);
      const mesKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = `${MESES_CORTOS[d.getMonth()]} ${String(d.getFullYear()).slice(-2)}`;
      radarIndex.set(mesKey, proximosVencimientos.length);
      proximosVencimientos.push({ mes: label, mesKey, cantidad: 0 });
    }

    let vencenEn30 = 0;
    let vencenEn60 = 0;
    let vencenEn90 = 0;

    polizasSegmento.forEach((p) => {
      const est = normalizarEstadoPoliza(p.estado, p.fechaVencimiento, hoy);
      if (est !== 'Vigente') return;

      const fv = new Date(p.fechaVencimiento);
      const dias = Math.ceil((fv.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24));

      if (dias >= 0 && dias <= 30) vencenEn30++;
      if (dias > 30 && dias <= 60) vencenEn60++;
      if (dias > 60 && dias <= 90) vencenEn90++;

      const keyVenc = `${fv.getFullYear()}-${String(fv.getMonth() + 1).padStart(2, '0')}`;
      if (radarIndex.has(keyVenc)) {
        proximosVencimientos[radarIndex.get(keyVenc)!].cantidad++;
      }
    });

    // 10. Métricas de Siniestros
    const siniestrosAbiertos = siniestrosSegmento.filter((s) => s.estadoSiniestro !== 'Cerrado').length;
    const siniestrosPeriodo =
      periodo === 'historico'
        ? siniestrosSegmento.length
        : siniestrosSegmento.filter((s) => enPeriodo(new Date(s.fechaCreacion), fechaInicioActual, fechaFinActual)).length;
    const siniestrosCerradosPeriodo =
      periodo === 'historico'
        ? siniestrosSegmento.filter((s) => s.estadoSiniestro === 'Cerrado').length
        : siniestrosSegmento.filter(
            (s) => s.fechaCierre && enPeriodo(new Date(s.fechaCierre), fechaInicioActual, fechaFinActual)
          ).length;

    const polizasConSiniestro = new Set(siniestrosSegmento.map((s) => s.polizaId)).size;
    const tasaSiniestralidad =
      polizasSegmento.length > 0 ? Number(((polizasConSiniestro / polizasSegmento.length) * 100).toFixed(1)) : 0;

    // 11. KPIs Derivados (Tendencia, Retención, Cross-Selling, Cobranza)
    const polizasPeriodoActual = polizasActuales.length;
    const polizasPeriodoAnterior = polizasAnteriores.length;
    let tendenciaPorcentaje = 0;
    if (periodo !== 'historico' && polizasPeriodoAnterior > 0) {
      tendenciaPorcentaje = Math.round(((polizasPeriodoActual - polizasPeriodoAnterior) / polizasPeriodoAnterior) * 100);
    } else if (periodo !== 'historico' && polizasPeriodoAnterior === 0 && polizasPeriodoActual > 0) {
      tendenciaPorcentaje = 100;
    }

    const baseRetencion = renovadasSegmento + vencidasSegmento + anuladasSegmento;
    const tasaRetencion =
      baseRetencion > 0
        ? Math.round((renovadasSegmento / baseRetencion) * 100)
        : vigentesSegmento > 0
        ? 100
        : 0;

    const aseguradosConPolizaActiva = polizasActivasPorCliente.size;
    const polizasPorCliente =
      aseguradosConPolizaActiva > 0
        ? Number((vigentesSegmento / aseguradosConPolizaActiva).toFixed(2))
        : 0;
    const clientesMonopoliza = Array.from(polizasActivasPorCliente.values()).filter((v) => v === 1).length;

    const cuotasExigibles = cuotasPagadas + cuotasVencidasImpagas;
    const tasaCobranza =
      cuotasExigibles > 0 ? Math.round((cuotasPagadas / cuotasExigibles) * 100) : 100;

    const porcentajeCobroAutomatico =
      totalConFormaPago > 0 ? Math.round((totalCobroAutomatico / totalConFormaPago) * 100) : 0;

    // 12. Insights Automáticos (Diagnóstico Ejecutivo)
    const insights: Array<{ tipo: 'warning' | 'success' | 'info' | 'opportunity'; titulo: string; descripcion: string }> = [];

    if (porCompania.length > 1 && porCompania[0].porcentaje >= 55) {
      insights.push({
        tipo: 'warning',
        titulo: `Alta concentración en ${porCompania[0].name}`,
        descripcion: `El ${porCompania[0].porcentaje}% de la producción está en una sola compañía. Diversificar reduce el riesgo ante cambios de suscripción o comisiones.`,
      });
    }

    if (clientesMonopoliza >= 5) {
      const pctMono =
        aseguradosConPolizaActiva > 0
          ? Math.round((clientesMonopoliza / aseguradosConPolizaActiva) * 100)
          : 0;
      insights.push({
        tipo: 'opportunity',
        titulo: `${clientesMonopoliza} clientes con 1 sola póliza (${pctMono}%)`,
        descripcion: `Tu promedio actual es de ${polizasPorCliente} pólizas por asegurado. Ofrecer Combinado Familiar, Vida o AP a estos clientes es la vía más rentable de crecer.`,
      });
    }

    if (cuotasVencidasImpagas > 0) {
      insights.push({
        tipo: 'warning',
        titulo: `${cuotasVencidasImpagas} cuotas de refacturación vencidas impagas`,
        descripcion: `Tu tasa de cobranza al día es del ${tasaCobranza}%. Revisá el seguimiento de cuotas para evitar anulaciones por falta de pago.`,
      });
    } else if (totalConFormaPago > 0 && porcentajeCobroAutomatico < 45) {
      insights.push({
        tipo: 'info',
        titulo: `Solo el ${porcentajeCobroAutomatico}% paga con débito automático`,
        descripcion: `Migrar clientes de cupón/efectivo a tarjeta o CBU reduce la morosidad y te ahorra horas de seguimiento mensual.`,
      });
    }

    const mesPico = [...proximosVencimientos].sort((a, b) => b.cantidad - a.cantidad)[0];
    if (mesPico && mesPico.cantidad > 0) {
      insights.push({
        tipo: 'info',
        titulo: `Pico de renovaciones en ${mesPico.mes} (${mesPico.cantidad} pólizas)`,
        descripcion: `En los próximos 30 días vencen ${vencenEn30} pólizas y en el rango 31-60 días otras ${vencenEn60}. Planificá las cotizaciones con anticipación.`,
      });
    }

    if (insights.length < 3 && tasaRetencion >= 75 && vigentesSegmento > 0) {
      insights.push({
        tipo: 'success',
        titulo: `Retención saludable (${tasaRetencion}%)`,
        descripcion: `Mantenés ${vigentesSegmento} pólizas vigentes activas con un buen nivel de continuidad en tu cartera.`,
      });
    }

    res.json({
      // Retrocompatibilidad
      porCompania,
      porTipo,
      porEstado,
      siniestrosAbiertos,
      tendencia: {
        porcentaje: tendenciaPorcentaje,
        unidadesActuales: polizasPeriodoActual,
        unidadesAnteriores: polizasPeriodoAnterior,
      },
      // Nuevos bloques BI
      meta: {
        agenciaNombre:
          productorInfo?.agencia?.nombre ||
          `${productorInfo?.nombre || ''} ${productorInfo?.apellido || ''}`.trim() ||
          'Mi Agencia',
        agenciaCuit: productorInfo?.agencia?.cuit || '',
        agenciaEmail: productorInfo?.agencia?.email || '',
        periodoLabel,
        fechaGeneracion: new Date().toISOString(),
        filtrosDisponibles: {
          companias: todasCompanias,
          ramas: ramasDisponibles,
        },
      },
      kpis: {
        polizasVigentes: vigentesSegmento,
        totalPolizasPeriodo: polizasPeriodoActual,
        totalPolizasHistorico: polizasSegmento.length,
        tendenciaPorcentaje,
        unidadesAnteriores: polizasPeriodoAnterior,
        tasaRetencion,
        renovadas: renovadasSegmento,
        vencidas: vencidasSegmento,
        anuladas: anuladasSegmento,
        aseguradosTotales: todosAsegurados.length,
        aseguradosConPolizaActiva,
        polizasPorCliente,
        clientesMonopoliza,
        siniestrosAbiertos,
        siniestrosPeriodo,
        siniestrosCerradosPeriodo,
        tasaSiniestralidad,
        porcentajeCobroAutomatico,
        cuotas: {
          pagadas: cuotasPagadas,
          vencidasImpagas: cuotasVencidasImpagas,
          porVencer: cuotasPorVencer,
          tasaCobranza,
        },
        vencimientosResumen: {
          en30Dias: vencenEn30,
          en60Dias: vencenEn60,
          en90Dias: vencenEn90,
        },
      },
      evolucionMensual,
      proximosVencimientos,
      porFormaPago,
      porTipoCliente,
      insights: insights.slice(0, 4),
    });
  } catch (error) {
    console.error('Error al procesar los gráficos:', error);
    res.status(500).json({ error: 'Error al procesar los gráficos' });
  }
});

export default router;