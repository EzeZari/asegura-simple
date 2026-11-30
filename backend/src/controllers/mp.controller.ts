import { Request, Response } from 'express';
import { MercadoPagoConfig, PreApproval, Payment } from 'mercadopago';
import { prisma } from '../config/db';

const client = new MercadoPagoConfig({ accessToken: process.env.MERCADO_PAGO_ACCESS_TOKEN || '' });

export const crearSuscripcion = async (req: any, res: any) => {
  try {
    const { plan, email, mpEmail, codigoDescuento } = req.body;

    if (!email || typeof email !== "string") {
      return res.status(400).json({ error: "El correo electrónico es obligatorio." });
    }

    const planes: Record<string, { title: string; price: number }> = {
      BASICO: { title: "AseguraSimple - Plan Básico", price: 9990 },
      PROFESIONAL: { title: "AseguraSimple - Plan Profesional", price: 14990 },
      AGENCIA: { title: "AseguraSimple - Plan Agencia", price: 24990 },
    };

    const planSeleccionado = planes[plan];

    if (!planSeleccionado) {
      return res.status(400).json({ error: "El plan seleccionado no es válido." });
    }

    const usuario = await prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
    });

    if (!usuario) {
      return res.status(404).json({ error: "No se encontró el usuario." });
    }

    const accessToken = process.env.MERCADO_PAGO_ACCESS_TOKEN;
    if (!accessToken) {
      return res.status(500).json({ error: "La configuración de pagos está incompleta." });
    }

    let precioFinal = planSeleccionado.price;
    let tituloPlan = planSeleccionado.title;

    if (codigoDescuento) {
      const cuponDb = await prisma.descuento.findUnique({
        where: { codigo: codigoDescuento.trim().toUpperCase() }
      });

      if (cuponDb && cuponDb.activo) {
        const rebaja = cuponDb.porcentaje;
        precioFinal = Math.round(precioFinal - (precioFinal * rebaja));
        tituloPlan = `${tituloPlan} (Cupón: ${cuponDb.codigo})`;
      }
    }

    const frontendUrl = (process.env.FRONTEND_URL || "https://www.asegurasimple.com").replace(/\/+$/, "");
    const correoPago = (typeof mpEmail === "string" && mpEmail.trim() ? mpEmail : email).trim().toLowerCase();

    const bodyMP = {
      reason: tituloPlan,
      auto_recurring: {
        frequency: 1,
        frequency_type: "months",
        transaction_amount: precioFinal, 
        currency_id: "ARS",
      },
      back_url: `${frontendUrl}/login`,
      external_reference: String(usuario.id),
      payer_email: correoPago,
    };

    console.log("=== BODY ENVIADO A MERCADO PAGO ===", JSON.stringify({ ...bodyMP, payer_email: "[OCULTO]" }, null, 2));

    const respuestaMP = await fetch("https://api.mercadopago.com/preapproval", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(bodyMP),
    });

    const textoRespuesta = await respuestaMP.text();
    let datosMP: any;
    try { datosMP = JSON.parse(textoRespuesta); } catch { datosMP = { respuestaOriginal: textoRespuesta }; }

    if (!respuestaMP.ok) {
      console.error("HTTP:", respuestaMP.status, "Respuesta:", JSON.stringify(datosMP, null, 2));
      return res.status(502).json({
        error: "Mercado Pago rechazó la creación de la suscripción.",
        codigoMP: respuestaMP.status,
      });
    }

    if (!datosMP?.init_point) {
      return res.status(502).json({ error: "Mercado Pago no devolvió el enlace de pago." });
    }

    return res.status(200).json({ init_point: datosMP.init_point });
  } catch (error: any) {
    console.error("Mensaje:", error?.message);
    return res.status(500).json({ error: "Ocurrió un error al crear la suscripción." });
  }
};

export const webhookMercadoPago = async (req: Request, res: Response): Promise<void> => {
  res.status(200).send("OK");
  try {
    const { type, topic, data } = req.body;
    const evento = type || topic;

    if (evento === 'subscription_preapproval' && data?.id) {
      const preapproval = new PreApproval(client);
      const suscripcionMP = await preapproval.get({ id: data.id });
      
      const refRaw = suscripcionMP.external_reference || "";
      let user = null;
      let planNombre = "";

      if (refRaw.includes("---")) {
        const partes = refRaw.split("---");
        planNombre = partes[1];
        const refId = partes[0];
        user = refId.includes('@') 
          ? await prisma.user.findUnique({ where: { email: refId } }) 
          : await prisma.user.findUnique({ where: { id: Number(refId) } });
      } else if (refRaw.includes("_plan_")) {
        const partes = refRaw.split("_plan_");
        planNombre = partes[1];
        const refId = partes[0].replace("user_", "");
        user = await prisma.user.findUnique({ where: { id: Number(refId) } });
      } else {
        user = await prisma.user.findUnique({ where: { id: Number(refRaw) } });
        const reason = (suscripcionMP.reason || "").toUpperCase();
        if (reason.includes("PROFESIONAL")) planNombre = "PROFESIONAL";
        else if (reason.includes("AGENCIA")) planNombre = "AGENCIA";
        else planNombre = "BASICO";
      }

      if (user && planNombre) {
        if (suscripcionMP.status === 'authorized') {
          await prisma.user.update({ where: { id: user.id }, data: { plan: planNombre as any } });
          const fechaVencimiento = new Date();
          fechaVencimiento.setDate(fechaVencimiento.getDate() + 30);
          fechaVencimiento.setUTCHours(12, 0, 0, 0);

          await prisma.suscripcion.upsert({
            where: { userId: user.id },
            update: { mpPreapprovalId: suscripcionMP.id, estado: "autorizado", fechaVencimiento },
            create: { userId: user.id, mpPreapprovalId: suscripcionMP.id, estado: "autorizado", fechaVencimiento }
          });
        } else if (suscripcionMP.status === 'cancelled' || suscripcionMP.status === 'paused') {
          // Solo pausa o cancela si coincide con la suscripción activa actual (evita que suscripciones viejas pisen la nueva)
          await prisma.suscripcion.updateMany({
            where: {
              userId: user.id,
              mpPreapprovalId: suscripcionMP.id,
            },
            data: { estado: suscripcionMP.status }
          });
        }
      }
    }

    if (evento === 'payment' && data?.id) {
      const payment = new Payment(client);
      const infoPago = await payment.get({ id: data.id });
      let user = null;
      if (infoPago.external_reference) {
        const refRaw = infoPago.external_reference;
        if (refRaw.includes("---")) {
          const idStr = refRaw.split("---")[0];
          user = idStr.includes('@') 
            ? await prisma.user.findUnique({ where: { email: idStr } }) 
            : await prisma.user.findUnique({ where: { id: Number(idStr) } });
        } else if (refRaw.includes("_plan_")) {
          const refId = refRaw.split("_plan_")[0].replace("user_", "");
          user = await prisma.user.findUnique({ where: { id: Number(refId) } });
        } else {
          user = await prisma.user.findUnique({ where: { id: Number(refRaw) } });
        }
      } else if (infoPago.payer?.email) {
        user = await prisma.user.findUnique({ where: { email: infoPago.payer.email } });
      }

      if (user) {
        const mpPagoId = infoPago.id?.toString() || data.id.toString();
        const pagoExistente = await prisma.pago.findUnique({ where: { mpPagoId } });
        const yaEstabaAprobado = pagoExistente?.estado === 'approved';

        if (!pagoExistente) {
          await prisma.pago.create({
            data: {
              userId: user.id,
              mpPagoId,
              monto: infoPago.transaction_amount || 0,
              moneda: infoPago.currency_id || "ARS",
              estado: infoPago.status || "desconocido",
              metodoPago: infoPago.payment_type_id || "desconocido",
            }
          });
        } else {
          await prisma.pago.update({
            where: { mpPagoId },
            data: { estado: infoPago.status || pagoExistente.estado }
          });
        }

        // Si entra un pago aprobado nuevo, reactiva la suscripción (limpia estados "paused"/"pendiente") y extiende 30 días
        if (infoPago.status === 'approved' && !yaEstabaAprobado) {
          const fechaBase = infoPago.date_approved ? new Date(infoPago.date_approved) : new Date();
          const nuevaFechaVencimiento = new Date(fechaBase);
          nuevaFechaVencimiento.setDate(nuevaFechaVencimiento.getDate() + 30);
          nuevaFechaVencimiento.setUTCHours(12, 0, 0, 0);

          const suscripcionActual = await prisma.suscripcion.findUnique({
            where: { userId: user.id }
          });

          const fechaFinal =
            suscripcionActual?.fechaVencimiento &&
            new Date(suscripcionActual.fechaVencimiento) > nuevaFechaVencimiento
              ? suscripcionActual.fechaVencimiento
              : nuevaFechaVencimiento;

          await prisma.suscripcion.upsert({
            where: { userId: user.id },
            update: {
              estado: "autorizado",
              fechaVencimiento: fechaFinal,
            },
            create: {
              userId: user.id,
              mpPreapprovalId: `pago_${mpPagoId}`,
              estado: "autorizado",
              fechaVencimiento: fechaFinal,
            }
          });
        }
      }
    }
  } catch (error) {
    console.error("Error procesando Webhook de MP:", error);
  }
};

export const cancelarSuscripcion = async (req: any, res: Response): Promise<void> => {
  try {
    const idBruto = req.user?.userId || req.user?.id || req.usuario?.id || req.userId;
    if (!idBruto) {
      res.status(401).json({ error: "No se pudo extraer el ID del usuario del token." });
      return;
    }
    const userId = Number(idBruto);
    const user = await prisma.user.findUnique({ where: { id: userId }, include: { suscripcion: true } });
    if (!user || !user.suscripcion || !user.suscripcion.mpPreapprovalId) {
      res.status(400).json({ error: "No se encontró una suscripción activa para cancelar." });
      return;
    }
    const preapproval = new PreApproval(client);
    await preapproval.update({ id: user.suscripcion.mpPreapprovalId, body: { status: 'cancelled' } });
    await prisma.suscripcion.update({ where: { userId: user.id }, data: { estado: 'cancelled' } });
    res.json({ success: true, message: "Suscripción cancelada correctamente." });
  } catch (error: any) {
    res.status(500).json({ error: "Error interno al intentar cancelar la suscripción." });
  }
};

export const obtenerHistorialPagos = async (req: any, res: Response): Promise<void> => {
  try {
    const userId = Number(req.user?.userId || req.user?.id || req.usuario?.id || req.userId);
    if (!userId) {
      res.status(401).json({ error: "No autorizado" });
      return;
    }
    const pagos = await prisma.pago.findMany({ where: { userId }, orderBy: { fechaPago: 'desc' } });
    res.json(pagos);
  } catch (error) {
    res.status(500).json({ error: "Error interno al obtener pagos." });
  }
};