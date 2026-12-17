import { useMemo, useState } from "react";
import { Plus, Check, Video, Euro, CheckCircle2, XCircle, Pencil, Trash2, Download, RefreshCw } from "lucide-react";
import type { Cita } from "../types";
import SectionHeader from "../components/common/SectionHeader";
import Button from "../components/common/Button";
import Card from "../components/common/Card";
import { MESES, parseBackendDate, getTimeFromBackendDate, getDateFromBackendDate } from "../utils/format";
import { estaCobrada } from "../utils/citas";
import "./CalendarioPage.css";

interface Props {
  citas: Cita[];
  onOpenModal: () => void;
  onEditCita: (cita: Cita) => void;
  onDeleteCita: (id: number) => void;
  onCompleteCita: (id: number) => void;
  onCancelCita: (id: number) => void;
  onImportarEventos?: () => Promise<void>;
  onSincronizarCambios?: () => Promise<void>;
  googleDisponible?: boolean; // el servidor tiene Google Calendar configurado
  googleAutenticado?: boolean;
}

const DIA_SEMANA = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

// true si la cita ya se hizo y está cobrada: se muestra atenuada con ✓
function estaTerminada(cita: Cita): boolean {
  return cita.estado === "realizadas" && estaCobrada(cita);
}

// Icono y texto oculto (para lectores de pantalla) que acompañan al color.
// El estado manda sobre el tipo: una cita online sin cobrar muestra €.
function IconoCita({ cita }: { cita: Cita }) {
  if (cita.estado === "cancelada") return <span className="sr-only">Cancelada: </span>;
  if (estaTerminada(cita)) {
    return (
      <>
        <Check size={12} className="calendar-appointment__icon" aria-hidden="true" />
        <span className="sr-only">Realizada y cobrada: </span>
      </>
    );
  }
  if (cita.estado === "realizadas") {
    return (
      <>
        <Euro size={12} className="calendar-appointment__icon" aria-hidden="true" />
        <span className="sr-only">Sin cobrar: </span>
      </>
    );
  }
  if (getAppointmentDisplayType(cita) === "online") {
    return (
      <>
        <Video size={12} className="calendar-appointment__icon" aria-hidden="true" />
        <span className="sr-only">Online: </span>
      </>
    );
  }
  return null;
}

// Clase CSS según el estado de la cita (el color base lo pone el tipo: presencial u online).
// Una sola función para el calendario y para el detalle del día.
function claseDeEstado(cita: Cita): string {
  if (cita.estado === "cancelada") return "calendar-appointment--cancelada";
  if (cita.estado === "realizadas") {
    return estaCobrada(cita) ? "calendar-appointment--realizadas" : "calendar-appointment--sin-pago";
  }
  return "";
}

function buildMonthMatrix(activeDate: Date) {
  const year = activeDate.getFullYear();
  const month = activeDate.getMonth();
  const firstOfMonth = new Date(year, month, 1);
  const dayOffset = (firstOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: Array<{ date: Date | null; key: string; isCurrentMonth: boolean }> = [];

  for (let i = 0; i < dayOffset; i += 1) {
    cells.push({ date: null, key: `empty-prev-${i}`, isCurrentMonth: false });
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = new Date(year, month, day);
    cells.push({ date, key: getDateKey(date), isCurrentMonth: true });
  }

  const remainder = cells.length % 7;
  if (remainder > 0) {
    const fillCount = 7 - remainder;
    for (let i = 0; i < fillCount; i += 1) {
      cells.push({ date: null, key: `empty-after-${i}`, isCurrentMonth: false });
    }
  }

  return cells;
}

function getDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getAppointmentDisplayType(cita: Cita) {
  const ubicacion = cita.ubicacion.toLowerCase();
  if (ubicacion === "online") return "online";
  return "presencial";
}

export default function CalendarioPage({
  citas,
  onOpenModal,
  onEditCita,
  onDeleteCita,
  onCompleteCita,
  onCancelCita,
  onImportarEventos,
  onSincronizarCambios,
  googleDisponible = false,
  googleAutenticado = false,
}: Props) {
  const [activeDate, setActiveDate] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });

  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedAppointment, setSelectedAppointment] = useState<Cita | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  const citasPorDia = useMemo(() => {
    const map = new Map<string, Cita[]>();

    citas
      .slice()
      .sort((a, b) => parseBackendDate(a.fechaHora).getTime() - parseBackendDate(b.fechaHora).getTime())
      .forEach((cita) => {
        const key = getDateFromBackendDate(cita.fechaHora);
        const bucket = map.get(key) ?? [];
        bucket.push(cita);
        map.set(key, bucket);
      });

    return map;
  }, [citas]);

  const monthMatrix = useMemo(() => buildMonthMatrix(activeDate), [activeDate]);
  const monthLabel = `${MESES[activeDate.getMonth()]} ${activeDate.getFullYear()}`;
  const todayKey = getDateKey(new Date());

  const handlePrevMonth = () => {
    setActiveDate((current) => new Date(current.getFullYear(), current.getMonth() - 1, 1));
    setSelectedDate(null);
    setSelectedAppointment(null);
  };

  const handleNextMonth = () => {
    setActiveDate((current) => new Date(current.getFullYear(), current.getMonth() + 1, 1));
    setSelectedDate(null);
    setSelectedAppointment(null);
  };

  const handleSelectDay = (key: string) => {
    setSelectedDate((current) => (current === key ? null : key));
    setSelectedAppointment(null);
  };

  const handleSelectAppointment = (cita: Cita, dateKey: string) => {
    setSelectedDate(dateKey);
    setSelectedAppointment(cita);
  };

  const handleCompleteCita = (id: number) => {
    onCompleteCita(id);
    setSelectedDate(null);
    setSelectedAppointment(null);
  };

  const handleCancelCita = (id: number) => {
    if (window.confirm("¿Cancelar esta cita?")) {
      onCancelCita(id);
      setSelectedDate(null);
      setSelectedAppointment(null);
    }
  };

  const handleDeleteCita = (id: number) => {
    onDeleteCita(id);
    // Cerrar el popup después de eliminar
    setSelectedDate(null);
    setSelectedAppointment(null);
  };

  const handleImportarEventos = async () => {
    if (!googleAutenticado) {
      alert("⚠️ Necesitas autenticarte con Google Calendar primero.\n\nVe a Ajustes > Conectar Google Calendar");
      return;
    }
    if (!onImportarEventos) {
      alert("No hay conexión con Google Calendar");
      return;
    }
    try {
      setIsImporting(true);
      await onImportarEventos();
    } catch (error) {
      // El error ya se maneja en App.tsx
      console.error("Error al importar eventos:", error);
    } finally {
      setIsImporting(false);
    }
  };

  const handleSincronizarCambios = async () => {
    if (!googleAutenticado) {
      alert("⚠️ Necesitas autenticarte con Google Calendar primero.\n\nVe a Ajustes > Conectar Google Calendar");
      return;
    }
    if (!onSincronizarCambios) {
      alert("No hay conexión con Google Calendar");
      return;
    }
    try {
      setIsSyncing(true);
      await onSincronizarCambios();
    } catch (error) {
      // El error ya se maneja en App.tsx
      console.error("Error al sincronizar cambios:", error);
    } finally {
      setIsSyncing(false);
    }
  };

  const selectedCitas = selectedAppointment
    ? [selectedAppointment]
    : selectedDate
      ? citasPorDia.get(selectedDate) ?? []
      : [];

  const selectedDateLabel = selectedAppointment
    ? `Cita: ${selectedAppointment.identificador}`
    : selectedDate
      ? new Intl.DateTimeFormat("es-ES", {
        weekday: "long",
        day: "2-digit",
        month: "long",
        year: "numeric",
      }).format(new Date(selectedDate))
      : "Selecciona un día";

  return (
    <div>
      <SectionHeader
        title="Calendario de Citas"
        subtitle="Gestiona todas tus sesiones de psicología"
        action={
          <div style={{ display: "flex", gap: "10px" }}>
            {/* Los botones de Google solo existen si el servidor tiene Google configurado */}
            {googleDisponible && (
              <>
                <Button 
                  onClick={handleImportarEventos} 
                  disabled={isImporting || !googleAutenticado}
                  variant={googleAutenticado ? "primary" : "secondary"}
                  title={googleAutenticado ? "Importar eventos de Google Calendar" : "Autentica con Google Calendar primero"}
                >
                  <Download size={18} /> {isImporting ? "Importando..." : "Importar eventos"}
                </Button>
                <Button 
                  onClick={handleSincronizarCambios} 
                  disabled={isSyncing || !googleAutenticado}
                  variant={googleAutenticado ? "primary" : "secondary"}
                  title={googleAutenticado ? "Sincronizar cambios desde Google Calendar" : "Autentica con Google Calendar primero"}
                >
                  <RefreshCw size={18} className={isSyncing ? "animate-spin" : ""} /> {isSyncing ? "Sincronizando..." : "Sincronizar"}
                </Button>
              </>
            )}
            <Button onClick={onOpenModal}>
              <Plus size={18} /> Nueva Cita
            </Button>
          </div>
        }
      />

      <Card>
        <div className="calendar-page">
          <div className="calendar-page__toolbar">
            <div>
              <div className="calendar-page__month-label">{monthLabel}</div>
              <div className="calendar-legend">
                <div className="calendar-legend__item">
                  <span className="calendar-legend__dot calendar-legend__dot--presencial" />
                  Presencial
                </div>
                <div className="calendar-legend__item">
                  <span className="calendar-legend__dot calendar-legend__dot--online" />
                  <Video size={12} aria-hidden="true" /> Online
                </div>
                <div className="calendar-legend__item">
                  <span className="calendar-legend__dot calendar-legend__dot--sin-pago" />
                  <Euro size={12} aria-hidden="true" /> Sin cobrar
                </div>
                <div className="calendar-legend__item">
                  <span className="calendar-legend__dot calendar-legend__dot--realizadas" />
                  <Check size={12} aria-hidden="true" /> Realizada y cobrada
                </div>
                <div className="calendar-legend__item calendar-legend__item--cancelada">
                  <span className="calendar-legend__dot calendar-legend__dot--cancelada" />
                  Cancelada
                </div>
              </div>
            </div>

            <div className="calendar-page__nav-buttons">
              <Button variant="secondary" onClick={handlePrevMonth}>
                Anterior
              </Button>
              <Button variant="secondary" onClick={handleNextMonth}>
                Siguiente
              </Button>
            </div>
          </div>

          <div className="calendar-page__calendar">
            <div className="calendar-weekdays">
              {DIA_SEMANA.map((weekday) => (
                <div key={weekday} className="calendar-weekday">
                  {weekday}
                </div>
              ))}
            </div>

            <div className="calendar-grid">
              {monthMatrix.map((cell) => {
                const { date, key } = cell;

                if (!date) {
                  return <div key={key} className="calendar-day calendar-day--empty" />;
                }

                const citasDelDia = citasPorDia.get(key) ?? [];
                const isToday = key === todayKey;
                const isSelected = key === selectedDate;

                return (
                  <div
                    key={key}
                    role="button"
                    tabIndex={0}
                    className={`calendar-day ${isToday ? "calendar-day--today" : ""} ${isSelected ? "calendar-day--selected" : ""}`}
                    onClick={() => handleSelectDay(key)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        handleSelectDay(key);
                      }
                    }}
                  >
                    <div className="calendar-day__header">
                      <span>{date.getDate()}</span>
                      {citasDelDia.length > 0 && (
                        <span className="calendar-day__badge">{citasDelDia.length}</span>
                      )}
                    </div>

                    <div className="calendar-day__appointments">
                      {citasDelDia.slice(0, 2).map((cita) => {
                        const tipoCita = getAppointmentDisplayType(cita);
                        const estadoClass = claseDeEstado(cita);

                        return (
                          <div
                            key={cita.id}
                            className={`calendar-appointment calendar-appointment--${tipoCita} ${estadoClass} ${selectedAppointment?.id === cita.id ? "calendar-appointment--selected" : ""}`}
                            onClick={(event) => {
                              event.stopPropagation();
                              handleSelectAppointment(cita, key);
                            }}
                          >
                            <div className="calendar-appointment__title">
                              <IconoCita cita={cita} />
                              {cita.identificador}
                            </div>
                            <div className="calendar-appointment__meta">
                              {getTimeFromBackendDate(cita.fechaHora)}
                            </div>
                          </div>
                        );
                      })}

                      {citasDelDia.length > 2 && (
                        <div className="calendar-day__more">+{citasDelDia.length - 2} más</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {selectedDate && (
              <div
                className="calendar-popup-overlay"
                onClick={() => {
                  setSelectedDate(null);
                  setSelectedAppointment(null);
                }}
              >
                <div className="calendar-popup" onClick={(event) => event.stopPropagation()}>
                  <div className="calendar-popup__header">
                    <div>
                      <h3>{selectedDateLabel}</h3>
                      <span>{selectedCitas.length} cita{selectedCitas.length === 1 ? "" : "s"}</span>
                    </div>
                    <button
                      type="button"
                      aria-label="Cerrar"
                      title="Cerrar"
                      className="calendar-popup__close"
                      onClick={() => {
                        setSelectedDate(null);
                        setSelectedAppointment(null);
                      }}
                    >
                      ×
                    </button>
                  </div>

                  <div className="calendar-popup__content">
                    {selectedCitas.length === 0 ? (
                      <p className="calendar-popup__empty">No hay citas para este día.</p>
                    ) : (
                      <div className="calendar-popup__list">
                        {selectedCitas.map((cita) => {
                          const tipoCita = getAppointmentDisplayType(cita);
                          const estadoClass = claseDeEstado(cita);
                          return (
                          <div key={cita.id} className="calendar-popup__item">
                            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                              <div className={`calendar-appointment calendar-appointment--${tipoCita} ${estadoClass}`} style={{ padding: "4px 10px", fontSize: 12, minWidth: 0, flexShrink: 0 }}>
                                {getTimeFromBackendDate(cita.fechaHora)}
                              </div>
                              <div>
                                <div className="calendar-popup__title">{cita.identificador}</div>
                                <div className="calendar-popup__meta">
                                  {cita.tarifa} · {cita.ubicacion}
                                </div>
                              </div>
                            </div>

                            <div className="calendar-popup__actions">
                              <Button variant="secondary" type="button" aria-label="Editar" title="Editar" onClick={() => onEditCita(cita)}>
                                <Pencil size={14} aria-hidden="true" />
                              </Button>
                              <Button variant="secondary" type="button" aria-label="Eliminar" title="Eliminar" onClick={() => handleDeleteCita(cita.id)}>
                                <Trash2 size={14} aria-hidden="true" />
                              </Button>
                              {/* ✓ = cobrar: abre el modal de efectivo / tarjeta */}
                              {cita.estado !== "cancelada" && !estaCobrada(cita) && (
                                <Button variant="secondary" type="button" aria-label="Cobrar" title="Cobrar" onClick={() => handleCompleteCita(cita.id)}>
                                  <CheckCircle2 size={14} aria-hidden="true" />
                                </Button>
                              )}
                              {/* Cancelar: cualquier cita que no esté ya cancelada, cobrada o no */}
                              {cita.estado !== "cancelada" && (
                                <Button variant="secondary" type="button" aria-label="Cancelar cita" title="Cancelar cita" onClick={() => handleCancelCita(cita.id)}>
                                  <XCircle size={14} aria-hidden="true" />
                                </Button>
                              )}
                            </div>
                          </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}