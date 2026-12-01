import { Pencil, Trash2, Calendar } from "lucide-react";
import type { Tarifa } from "../types";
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

  const handleDesconectarGoogle = () => {
    if (window.confirm("¿Desconectar de Google Calendar?")) {
      if (onGoogleDisconnect) {
        onGoogleDisconnect();
      }
    }
  };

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
                <p>✓ Conectado exitosamente con Google Calendar</p>
                <p style={{ margin: "10px 0", fontWeight: "bold" }}>
                  📧 {googleEmail}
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
                  >
                    <Pencil size={18} />
                  </button>
                  <button
                    className="icon-btn icon-btn--danger"
                    onClick={() => onDeleteTarifa(t.id)}
                    title="Eliminar tarifa"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Card>

    </div>
  );
}