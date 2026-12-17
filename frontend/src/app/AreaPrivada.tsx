import { Routes, Route } from "react-router-dom";
import { useState } from "react";
import Sidebar from "./components/layout/Sidebar";
import CalendarioPage from "./pages/CalendarioPage";
import IngresosPage from "./pages/IngresosPage";
import GastosPage from "./pages/GastosPage";
import AnalisisPage from "./pages/AnalisisPage";
import AjustesPage from "./pages/AjustesPage";
import NuevaCitaModal from "./components/calendar/NuevaCitaModal";
import TarifaModal from "./components/ajustes/TarifaModal";
import MetodoPagoModal from "./components/common/MetodoPagoModal";
import { ubicacionesIniciales } from "./data";
import type { Cita, FormaDePago, Tarifa } from "./types";
import type { Usuario } from "./utils/authApi";
import { useCitas } from "./hooks/useCitas";
import { useTarifas } from "./hooks/useTarifas";
import { useGoogleCalendar } from "./hooks/useGoogleCalendar";

interface Props {
  usuario: Usuario;
  onLogout: () => void;
}

// La parte de la app que se ve con la sesión iniciada. App la monta con
// key={usuario.id}: al cerrar sesión se desmonta y React descarta todos sus datos
// (citas, tarifas, Google, modales); con otra usuaria se crea una nueva, vacía.
export default function AreaPrivada({ usuario, onLogout }: Props) {
  const google = useGoogleCalendar(usuario.id);
  const { tarifas, crearTarifa, actualizarTarifa, eliminarTarifa } = useTarifas();
  const agenda = useCitas(usuario.id, { activo: google.activo, notificar: google.notificar });

  // Modal de cita: abierto y, si se está editando, qué cita
  const [modalCitaAbierto, setModalCitaAbierto] = useState(false);
  const [citaEditando, setCitaEditando] = useState<Cita | null>(null);
  // Modal de tarifa
  const [modalTarifaAbierto, setModalTarifaAbierto] = useState(false);
  const [tarifaEditando, setTarifaEditando] = useState<Tarifa | null>(null);
  // Modal de cobro (efectivo o tarjeta): la cita que se va a cobrar
  const [citaParaCobrar, setCitaParaCobrar] = useState<Cita | null>(null);

  const abrirModalCita = (cita: Cita | null) => {
    setCitaEditando(cita);
    setModalCitaAbierto(true);
  };
  const cerrarModalCita = () => {
    setModalCitaAbierto(false);
    setCitaEditando(null);
  };

  const abrirModalTarifa = (tarifa: Tarifa | null) => {
    setTarifaEditando(tarifa);
    setModalTarifaAbierto(true);
  };
  const cerrarModalTarifa = () => {
    setModalTarifaAbierto(false);
    setTarifaEditando(null);
  };

  const abrirModalCobro = (id: number) => {
    setCitaParaCobrar(agenda.citas.find((c) => c.id === id) ?? null);
  };
  const confirmarCobro = async (metodoPago: FormaDePago) => {
    if (citaParaCobrar) await agenda.cobrarCita(citaParaCobrar, metodoPago);
    setCitaParaCobrar(null);
  };

  return (
    <div className="app-layout">
      <Sidebar currentUser={usuario} onLogout={onLogout} />

      <main className="app-content">
        <Routes>
          <Route
            path="/"
            element={
              <CalendarioPage
                citas={agenda.citas}
                onOpenModal={() => abrirModalCita(null)}
                onEditCita={abrirModalCita}
                onDeleteCita={agenda.eliminarCita}
                onCompleteCita={abrirModalCobro}
                onCancelCita={agenda.cancelarCita}
                onImportarEventos={() => google.importarEventos(agenda.recargarCitas)}
                onSincronizarCambios={() => google.sincronizarCambios(agenda.recargarCitas)}
                googleDisponible={google.disponible}
                googleAutenticado={google.activo}
              />
            }
          />
          <Route path="/ingresos" element={<IngresosPage citas={agenda.citas} />} />
          <Route path="/gastos" element={<GastosPage usuarioId={usuario.id} />} />
          <Route path="/reportes" element={<AnalisisPage citas={agenda.citas} />} />
          <Route
            path="/ajustes"
            element={
              <AjustesPage
                tarifas={tarifas}
                onDeleteTarifa={eliminarTarifa}
                onOpenTarifaModal={() => abrirModalTarifa(null)}
                onEditTarifa={abrirModalTarifa}
                googleDisponible={google.disponible}
                googleAutenticado={google.activo}
                googleEmail={google.email}
                usuarioId={usuario.id}
                onGoogleDisconnect={google.desconectar}
              />
            }
          />
        </Routes>
      </main>

      <NuevaCitaModal
        // Igual que TarifaModal: una key por apertura reinicia el formulario
        key={modalCitaAbierto ? (citaEditando?.id ?? "nueva") : "cerrado"}
        open={modalCitaAbierto}
        onClose={cerrarModalCita}
        onCreate={agenda.crearCita}
        onUpdate={agenda.actualizarCita}
        citaEditando={citaEditando}
        citas={agenda.citas}
        tarifas={tarifas}
        ubicaciones={ubicacionesIniciales}
        defaultLocation={usuario.sede ?? undefined}
        identificadoresDisponibles={agenda.identificadoresDisponibles}
        getNuevoIdentificador={agenda.nuevoIdentificador}
        usuarioId={usuario.id}
      />

      <TarifaModal
        // Una key distinta por cada apertura hace que React cree el modal de cero,
        // con el formulario de la tarifa correcta, sin necesitar un useEffect.
        key={modalTarifaAbierto ? (tarifaEditando?.id ?? "nueva") : "cerrado"}
        open={modalTarifaAbierto}
        onClose={cerrarModalTarifa}
        onCreate={crearTarifa}
        onUpdate={actualizarTarifa}
        tarifaEditando={tarifaEditando}
      />

      <MetodoPagoModal
        open={citaParaCobrar !== null}
        onClose={() => setCitaParaCobrar(null)}
        onSelect={confirmarCobro}
      />

      {/* Aviso flotante (Google Calendar) */}
      {google.aviso && (
        <div
          style={{
            position: "fixed",
            top: "20px",
            right: "20px",
            backgroundColor: "#10b981",
            color: "white",
            padding: "16px 24px",
            borderRadius: "8px",
            boxShadow: "0 4px 6px rgba(0, 0, 0, 0.1)",
            zIndex: 9999,
            fontSize: "14px",
            fontWeight: "500",
            animation: "slideIn 0.3s ease-out",
            pointerEvents: "none",
          }}
        >
          {google.aviso}
        </div>
      )}

      <style>{`
        @keyframes slideIn {
          from { transform: translateX(400px); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
      `}</style>
    </div>
  );
}
