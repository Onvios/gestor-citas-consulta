import { useState } from "react";
import { Pencil, Trash2, Calendar } from "lucide-react";
import type { Tarifa } from "../types";
import ConfirmDialog from "../components/common/ConfirmDialog";
import SectionHeader from "../components/common/SectionHeader";
import Card from "../components/common/Card";
import Button from "../components/common/Button";
import { formatCurrency } from "../utils/format";
import { autenticarConGoogle } from "../utils/googleCalendarApi";
import "./AjustesPage.css";

interface Props {
  tarifas: Tarifa[];
  onDeleteTarifa: (id: number) => void;
  onOpenTarifaModal: () => void;
  onEditTarifa: (tarifa: Tarifa) => void;
  googleDisponible?: boolean; // el servidor tiene Google Calendar configurado
  googleAutenticado?: boolean;
  googleEmail?: string;
  usuarioId?: string;
  onGoogleDisconnect?: () => void;
}

export default function AjustesPage({
  tarifas,
  onDeleteTarifa,
  onOpenTarifaModal,
  onEditTarifa,
  googleDisponible = false,
  googleAutenticado = false,
  googleEmail,
  usuarioId,
  onGoogleDisconnect,
}: Props) {
  const handleConectarGoogle = () => {
    if (usuarioId) {
      autenticarConGoogle(usuarioId);
    }
  };

  // Qué hay pendiente de confirmar: desconectar Google o borrar una tarifa
  const [confirmarDesconexion, setConfirmarDesconexion] = useState(false);
  const [tarifaAEliminar, setTarifaAEliminar] = useState<Tarifa | null>(null);

  const handleDesconectarGoogle = () => setConfirmarDesconexion(true);

  return (
    <div>
      <SectionHeader
        title="Ajustes"
        subtitle="Configura tus tarifas e integraciones"
        action={<Button onClick={onOpenTarifaModal}>Nueva Tarifa</Button>}
      />

      {/* La tarjeta de Google solo aparece si el servidor lo tiene configurado */}
      {googleDisponible && (
        <Card>
          <div className="ajustes-block">
            <h3>Google Calendar</h3>
            {googleAutenticado ? (
              <div>
                <p>Conectado con Google Calendar</p>
                <p style={{ margin: "10px 0", fontWeight: "bold" }}>
                  {googleEmail}
                </p>
                <p>Las citas se sincronizarán automáticamente.</p>
              </div>
            ) : (
              <p>Conecta tu cuenta de Google Calendar para sincronizar las citas automáticamente</p>
            )}
            {!googleAutenticado ? (
              <Button
                onClick={handleConectarGoogle}
                className="btn-google"
              >
                <Calendar size={18} /> Conectar con Google Calendar
              </Button>
            ) : (
              <Button
                onClick={handleDesconectarGoogle}
                variant="secondary"
              >
                Desconectar de Google Calendar
              </Button>
            )}
          </div>
        </Card>
      )}

      <Card>
        <div className="ajustes-block">
          <h3>Tarifas de Sesiones</h3>

          <div className="ajustes-list">
            {tarifas.map((t) => (
              <div key={t.id} className="ajustes-item">
                <div>
                  <h4>{t.nombre}</h4>
                  <p>
                    {formatCurrency(t.precio)} · {t.duracion} min
                  </p>
                </div>

                <div className="ajustes-item__actions">
                  <button
                    className="icon-btn"
                    onClick={() => onEditTarifa(t)}
                    title="Editar tarifa"
                    aria-label="Editar tarifa"
                  >
                    <Pencil size={18} aria-hidden="true" />
                  </button>
                  <button
                    className="icon-btn icon-btn--danger"
                    onClick={() => setTarifaAEliminar(t)}
                    title="Eliminar tarifa"
                    aria-label="Eliminar tarifa"
                  >
                    <Trash2 size={18} aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Card>

      <ConfirmDialog
        open={confirmarDesconexion}
        titulo="¿Desconectar Google Calendar?"
        textoConfirmar="Desconectar"
        onConfirmar={() => {
          setConfirmarDesconexion(false);
          onGoogleDisconnect?.();
        }}
        onCancelar={() => setConfirmarDesconexion(false)}
      >
        <p>Las citas dejarán de sincronizarse con Google Calendar. Puedes volver a conectarlo cuando quieras.</p>
      </ConfirmDialog>

      <ConfirmDialog
        open={tarifaAEliminar !== null}
        titulo="¿Eliminar esta tarifa?"
        textoConfirmar="Eliminar"
        peligro
        onConfirmar={() => {
          if (tarifaAEliminar) onDeleteTarifa(tarifaAEliminar.id);
          setTarifaAEliminar(null);
        }}
        onCancelar={() => setTarifaAEliminar(null)}
      >
        {tarifaAEliminar && (
          <>
            <div className="confirm__ficha">
              <strong>{tarifaAEliminar.nombre}</strong>
              {formatCurrency(tarifaAEliminar.precio)} · {tarifaAEliminar.duracion} min
            </div>
            <p>Las citas que ya la usan no cambian: cada una guarda su propio precio y duración.</p>
          </>
        )}
      </ConfirmDialog>
    </div>
  );
}