"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, Users, CreditCard, Crown, Star, Zap, ChevronDown, ChevronUp } from "lucide-react";
import Toast from "@/components/ui/Toast";
import AdminHeader from "@/components/admin/AdminHeader";
import FiltrosAgencias from "@/components/admin/FiltrosAgencias";
import TablaAgencias from "@/components/admin/TablaAgencias";
import EstadisticasMRR from "@/components/admin/EstadisticasMRR";
import GestorComunicados from "@/components/admin/GestorComunicados";
import GestorDescuentos from "@/components/admin/GestorDescuentos"; 
import HistorialPagos from "@/components/admin/HistorialPagos";
import ModalEditarSuscripcion from "@/components/admin/ModalEditarSuscripcion";
import ModalCambiarPlan from "@/components/admin/ModalCambiarPlan";
import ModalEliminarCuenta from "@/components/admin/ModalEliminarCuenta";
import { useAuthStore } from "@/store/authStore";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

const normalizarEstadoSuscripcion = (estado?: string) => {
  const est = (estado || "pendiente").toLowerCase().trim();
  if (est === "approved" || est === "authorized") return "autorizado";
  if (est === "in_process") return "en_proceso";
  if (est === "cancelled") return "cancelado";
  return est;
};

export default function AdminDashboard() {
  const router = useRouter();
  
  const [loading, setLoading] = useState(true);
  const [agencias, setAgencias] = useState<any[]>([]);
  const [stats, setStats] = useState({ totalAgenciasActivas: 0, usuariosPagos: 0, usuariosTrial: 0, mrr: 0 });
  const [comunicado, setComunicado] = useState({ 
    mensajeBanner: "", activoBanner: false, tipoBanner: "blue",
    mensajeModal: "", activoModal: false, tipoModal: "blue"
  });
  
  const [isCuentasExpanded, setIsCuentasExpanded] = useState(true);
  const [refreshFinanceKey, setRefreshFinanceKey] = useState(0);

  // 🔥 MEMORIA DEL PANEL DE CUENTAS
  useEffect(() => {
    const guardado = localStorage.getItem("panel_cuentas");
    if (guardado !== null) setIsCuentasExpanded(JSON.parse(guardado));
  }, []);

  const toggleCuentas = () => {
    const nuevoEstado = !isCuentasExpanded;
    setIsCuentasExpanded(nuevoEstado);
    localStorage.setItem("panel_cuentas", JSON.stringify(nuevoEstado));
  };

  const [searchTerm, setSearchTerm] = useState("");
  const [filtroPlan, setFiltroPlan] = useState("TODOS");

  const [modalOpen, setModalOpen] = useState(false);
  const [editSubModalOpen, setEditSubModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  
  const [agenciaSeleccionada, setAgenciaSeleccionada] = useState<any>(null);
  const [agenciaAEliminar, setAgenciaAEliminar] = useState<any>(null);
  
  const [planSeleccionado, setPlanSeleccionado] = useState<string>("GRATUITO");
  const [subData, setSubData] = useState({ estado: "pendiente", fechaVencimiento: "" });
  
  const [isUpdating, setIsUpdating] = useState(false);
  const [isUpdatingSub, setIsUpdatingSub] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSavingComunicado, setIsSavingComunicado] = useState(false);
  const [toast, setToast] = useState({ show: false, msg: "" });

  const planesOptions = [
    { id: "GRATUITO", nombre: "Gratuito", icon: <CreditCard size={20} />, color: "text-gray-400", bg: "bg-gray-400/10", border: "border-gray-400/20" },
    { id: "BASICO", nombre: "Básico", icon: <Zap size={20} />, color: "text-cyan-400", bg: "bg-cyan-400/10", border: "border-cyan-400/20" },
    { id: "PROFESIONAL", nombre: "Profesional", icon: <Star size={20} />, color: "text-blue-400", bg: "bg-blue-400/10", border: "border-blue-400/20" },
    { id: "AGENCIA", nombre: "Agencia Elite", icon: <Crown size={20} />, color: "text-amber-400", bg: "bg-amber-400/10", border: "border-amber-400/20" }
  ];

  const fetchData = async () => {
    try {
      const token = localStorage.getItem("asegurasimple_admin_token");
      const [resAgencias, resComunicado, resStats] = await Promise.all([
        fetch(`${API_URL}/api/admin/agencias`, { headers: { "Authorization": `Bearer ${token}` } }),
        fetch(`${API_URL}/api/admin/comunicado`, { headers: { "Authorization": `Bearer ${token}` } }),
        fetch(`${API_URL}/api/admin/estadisticas`, { headers: { "Authorization": `Bearer ${token}` } })
      ]);

      if (!resAgencias.ok) throw new Error("Error al obtener cuentas");
      setAgencias(await resAgencias.json());

      if (resStats.ok) setStats(await resStats.json());

      if (resComunicado.ok) {
        const data = await resComunicado.json();
        if (data) setComunicado({
          mensajeBanner: data.mensajeBanner || "", activoBanner: data.activoBanner || false, tipoBanner: data.tipoBanner || "blue",
          mensajeModal: data.mensajeModal || "", activoModal: data.activoModal || false, tipoModal: data.tipoModal || "blue"
        });
      }
    } catch (error) {
      console.error(error);
      localStorage.removeItem("asegurasimple_admin_token");
      router.push("/admin/login");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!localStorage.getItem("asegurasimple_admin_token")) {
      router.push("/admin/login");
    } else {
      fetchData();
    }
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem("asegurasimple_admin_token");
    router.push("/admin/login");
  };

  const guardarComunicado = async () => {
    setIsSavingComunicado(true);
    try {
      const token = localStorage.getItem("asegurasimple_admin_token");
      const res = await fetch(`${API_URL}/api/admin/comunicado`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
        body: JSON.stringify(comunicado)
      });
      if (!res.ok) throw new Error("Error al guardar comunicado");
      setToast({ show: true, msg: "¡Anuncios globales actualizados!" });
    } catch (error) {
      setToast({ show: true, msg: "Error al actualizar los anuncios." });
    } finally {
      setIsSavingComunicado(false);
    }
  };

  const handleImpersonate = async (agencia: any) => {
    const nuevaPestana = window.open("", "_blank");
    if (nuevaPestana) {
      nuevaPestana.document.write(`
        <html>
          <head><title>Ingresando a cuenta...</title></head>
          <body style="background:#030712;color:#e5e7eb;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;">
            <p>Generando acceso seguro...</p>
          </body>
        </html>
      `);
    }

    try {
      setToast({ show: true, msg: `Generando acceso seguro para ${agencia.nombre}...` });
      const adminToken = localStorage.getItem("asegurasimple_admin_token");
      const res = await fetch(`${API_URL}/api/admin/impersonate/${agencia.id}`, {
        method: "POST",
        headers: { "Authorization": `Bearer ${adminToken}` }
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al intentar acceder a la cuenta");

      const secureFlag = window.location.protocol === "https:" ? "; Secure" : "";
      document.cookie = `next_auth_token=${data.token}; path=/; max-age=7200; SameSite=Lax${secureFlag}`;

      useAuthStore.setState({
        user: data.usuario,
        accessToken: data.token,
        showUpgradeModal: false,
        upgradeMessage: "",
        sessionExpired: false,
        puedeMostrarTour: false
      });

      setToast({ show: true, msg: "¡Acceso concedido! Abriendo panel..." });

      if (nuevaPestana) {
        nuevaPestana.location.href = "/inicio";
      } else {
        window.location.href = "/inicio";
      }
    } catch (error: any) {
      if (nuevaPestana) nuevaPestana.close();
      setToast({ show: true, msg: error.message || "Hubo un error al generar la sesión." });
    }
  };

  const confirmarCambioPlan = async () => {
    if (!agenciaSeleccionada) return;
    setIsUpdating(true);
    try {
      const token = localStorage.getItem("asegurasimple_admin_token");
      const res = await fetch(`${API_URL}/api/admin/agencias/${agenciaSeleccionada.id}/plan`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
        body: JSON.stringify({ nuevoPlan: planSeleccionado })
      });
      if (!res.ok) throw new Error("Error al actualizar el plan");
      await fetchData();
      setRefreshFinanceKey((prev) => prev + 1);
      setToast({ show: true, msg: "Plan actualizado con éxito" });
      setModalOpen(false);
    } catch (error) {
      setToast({ show: true, msg: "Hubo un error al actualizar el plan" });
    } finally {
      setIsUpdating(false);
    }
  };

  const confirmarEdicionSuscripcion = async () => {
    if (!agenciaSeleccionada) return;
    setIsUpdatingSub(true);
    try {
      const token = localStorage.getItem("asegurasimple_admin_token");
      const res = await fetch(`${API_URL}/api/admin/agencias/${agenciaSeleccionada.id}/suscripcion`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
        body: JSON.stringify(subData)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al actualizar la suscripción");
      await fetchData();
      setRefreshFinanceKey((prev) => prev + 1);
      setToast({ show: true, msg: "Suscripción actualizada correctamente" });
      setEditSubModalOpen(false);
    } catch (error: any) {
      setToast({ show: true, msg: error.message || "Hubo un error al actualizar la suscripción" });
    } finally {
      setIsUpdatingSub(false);
    }
  };

  const confirmarEliminacion = async () => {
    if (!agenciaAEliminar) return;
    setIsDeleting(true);
    try {
      const token = localStorage.getItem("asegurasimple_admin_token");
      const res = await fetch(`${API_URL}/api/admin/agencias/${agenciaAEliminar.id}`, { method: "DELETE", headers: { "Authorization": `Bearer ${token}` } });
      if (!res.ok) throw new Error((await res.json()).error || "Error al eliminar la cuenta");
      await fetchData();
      setRefreshFinanceKey((prev) => prev + 1);
      setToast({ show: true, msg: "Cuenta eliminada permanentemente del sistema" });
      setDeleteModalOpen(false);
    } catch (error: any) {
      setToast({ show: true, msg: error.message || "Error al eliminar la cuenta" });
    } finally {
      setIsDeleting(false);
    }
  };

  const agenciasFiltradas = agencias.filter((agencia) => {
    const matchSearch = agencia.nombre?.toLowerCase().includes(searchTerm.toLowerCase()) || agencia.email?.toLowerCase().includes(searchTerm.toLowerCase()) || agencia.id.toString() === searchTerm;
    const matchPlan = filtroPlan === "TODOS" || (agencia.plan || "GRATUITO") === filtroPlan;
    return matchSearch && matchPlan;
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="animate-pulse flex flex-col items-center gap-4">
          <ShieldCheck size={48} className="text-green-500 opacity-50" />
          <p className="text-gray-400 font-medium tracking-widest uppercase text-sm">Cargando Sistema Maestro...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-950 text-gray-200 selection:bg-green-500/30 font-sans relative pb-10">
      <AdminHeader onLogout={handleLogout} />

      <main className="max-w-7xl mx-auto px-4 md:px-6 py-6 md:py-10 flex flex-col gap-6 md:gap-8">
        <EstadisticasMRR stats={stats} />
        
        <GestorComunicados 
          comunicado={comunicado} 
          setComunicado={setComunicado} 
          onGuardar={guardarComunicado} 
          isSaving={isSavingComunicado} 
        />

        <GestorDescuentos />

        <HistorialPagos refreshKey={refreshFinanceKey} />

        <div className="bg-gray-900 border border-gray-800 rounded-3xl p-6 md:p-8 shadow-2xl flex flex-col transition-all duration-300 mt-2">
          <div 
            className={`flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer select-none ${isCuentasExpanded ? 'border-b border-gray-800 pb-6 mb-6' : ''}`}
            onClick={toggleCuentas}
          >
            <div>
              <h2 className="text-xl md:text-2xl font-bold text-white flex items-center gap-2">
                <Users className="text-gray-500 w-5 h-5 md:w-6 md:h-6" /> Cuentas Registradas
              </h2>
              <p className="text-sm md:text-base text-gray-400 mt-1">Radiografía completa de usuarios y suscripciones.</p>
            </div>
            
            <div className="flex items-center gap-3 self-end md:self-auto">
              <div className="bg-gray-950 border border-gray-800 px-4 py-2 rounded-xl flex items-center gap-2 shadow-inner">
                <span className="text-sm font-medium text-gray-400 hidden md:inline">Mostrados:</span>
                <span className="text-lg font-black text-green-500">
                  {agenciasFiltradas.length} <span className="text-sm font-normal text-gray-500">de {agencias.length}</span>
                </span>
              </div>
              <button className="p-2 bg-gray-800 hover:bg-gray-700 text-gray-400 rounded-full transition-colors shrink-0">
                {isCuentasExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
              </button>
            </div>
          </div>

          {isCuentasExpanded && (
            <div className="flex flex-col gap-4 animate-in fade-in slide-in-from-top-4 duration-300">
              <FiltrosAgencias searchTerm={searchTerm} setSearchTerm={setSearchTerm} filtroPlan={filtroPlan} setFiltroPlan={setFiltroPlan} />

              <TablaAgencias 
                agenciasFiltradas={agenciasFiltradas} 
                planesOptions={planesOptions}
                onImpersonate={handleImpersonate}
                onModificarPlan={(a) => { setAgenciaSeleccionada(a); setPlanSeleccionado(a.plan || "GRATUITO"); setModalOpen(true); }}
                onEditarSuscripcion={(a) => {
                  setAgenciaSeleccionada(a);
                  setSubData({
                    estado: normalizarEstadoSuscripcion(a.suscripcion?.estado),
                    fechaVencimiento: a.suscripcion?.fechaVencimiento
                      ? new Date(a.suscripcion.fechaVencimiento).toISOString().split('T')[0]
                      : ""
                  });
                  setEditSubModalOpen(true);
                }}
                onEliminarCuenta={(a) => { setAgenciaAEliminar(a); setDeleteModalOpen(true); }}
              />
            </div>
          )}
        </div>
      </main>

      <ModalEditarSuscripcion 
        isOpen={editSubModalOpen} onClose={() => setEditSubModalOpen(false)} 
        agencia={agenciaSeleccionada} subData={subData} setSubData={setSubData} 
        onConfirm={confirmarEdicionSuscripcion} isUpdating={isUpdatingSub} 
      />

      <ModalCambiarPlan 
        isOpen={modalOpen} onClose={() => setModalOpen(false)} 
        agencia={agenciaSeleccionada} planesOptions={planesOptions} 
        planSeleccionado={planSeleccionado} setPlanSeleccionado={setPlanSeleccionado} 
        onConfirm={confirmarCambioPlan} isUpdating={isUpdating} 
      />

      <ModalEliminarCuenta 
        isOpen={deleteModalOpen} onClose={() => setDeleteModalOpen(false)} 
        agencia={agenciaAEliminar} onConfirm={confirmarEliminacion} isDeleting={isDeleting} 
      />

      <Toast message={toast.msg} isVisible={toast.show} onClose={() => setToast({ ...toast, show: false })} />
    </div>
  );
}