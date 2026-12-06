import { useState, useMemo, useEffect, useRef } from "react";
import { X } from "lucide-react";
import type { Tarifa, Ubicacion, Cita, FormaDePago } from "../../types";
import Button from "../common/Button";
import { getTimeFromBackendDate, getDateFromBackendDate } from "../../utils/format";
import "./NuevaCitaModal.css";

interface Props {
  open: boolean;
  onClose: () => void;
  onCreate: (cita: Omit<Cita, "id">) => Promise<void>;
  onUpdate: (cita: Cita) => Promise<void>;
  citaEditando: Cita | null;
  tarifas: Tarifa[];
  ubicaciones: Ubicacion[];
  defaultLocation?: string;
  identificadoresDisponibles: string[];
  getNuevoIdentificador: () => string;
  usuarioId: string;
}

export default function NuevaCitaModal({
  open,
  onClose,
  onCreate,
  onUpdate,
  citaEditando,
  tarifas,
  ubicaciones,
  defaultLocation,
  identificadoresDisponibles,
  getNuevoIdentificador,
  usuarioId,
}: Props) {
  const initialFormData = useMemo(() => {
    if (!open) {
      return {
        identificador: "",
        tarifa: "",
        fecha: "",
        hora: "10:00",
        sessionType: "Presencial",
        metodoPago: "", // "" = sin cobrar
        notas: "",
      };
    }

    if (citaEditando) {
      // Usar funciones de string puro para evitar problemas de zona horaria
      const fechaStr = getDateFromBackendDate(citaEditando.fechaHora);
      const horaStr = getTimeFromBackendDate(citaEditando.fechaHora);

      return {
        identificador: citaEditando.identificador,
        tarifa: citaEditando.tarifa,
        fecha: fechaStr,
        hora: horaStr,
        sessionType:
          citaEditando.ubicacion.toLowerCase() === "online"
            ? "Online"
            : "Presencial",
        metodoPago: citaEditando.metodoPago ?? "", // "" = sin cobrar
        notas: citaEditando.notas,
      };
    }

    const today = new Date().toISOString().slice(0, 10);
    return {
      identificador: "",
      tarifa: tarifas[0]?.nombre || "",
      fecha: today,
      hora: "10:00",
      sessionType: "Presencial",
      metodoPago: "", // una cita nueva nace sin cobrar
      notas: "",
    };
  }, [open, citaEditando, tarifas]);

  const [userChanges, setUserChanges] = useState<Partial<typeof initialFormData>>({});
  const prevCitaIdRef = useRef<number | null>(null);

  // Resetear userChanges cuando cambia la cita que se está editando
  // Necesario para que el formulario muestre datos actualizados al cambiar de cita
  useEffect(() => {
    if (citaEditando?.id !== prevCitaIdRef.current) {
      setUserChanges({});
      prevCitaIdRef.current = citaEditando?.id || null;
    }
  }, [citaEditando?.id]);

  // Combinar datos iniciales con cambios del usuario
  const formData = { ...initialFormData, ...userChanges };

  if (!open) return null;

  const handleGenerarIdentificador = () => {
    setUserChanges((prev) => ({
      ...prev,
      identificador: getNuevoIdentificador(),
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.identificador.trim()) {
      alert("El identificador es obligatorio.");
      return;
    }

    if (!formData.fecha) {
      alert("La fecha es obligatoria.");
      return;
    }

    if (!formData.hora) {
      alert("La hora es obligatoria.");
      return;
    }

    const tarifaSeleccionada = tarifas.find((t) => t.nombre === formData.tarifa);

    if (!tarifaSeleccionada) {
      alert("Debes seleccionar una tarifa válida.");
      return;
    }

    const sedeBase = citaEditando
      ? citaEditando.sede
      : defaultLocation || ubicaciones[0]?.nombre || "";

    const datosBase = {
      usuarioId,
      identificador: formData.identificador.trim().toUpperCase(),
      tarifa: tarifaSeleccionada.nombre,
      precio: tarifaSeleccionada.precio,
      duracion: tarifaSeleccionada.duracion,
      ubicacion: formData.sessionType === "Online" ? "Online" : "Presencial",
      sede: sedeBase,
      // En el <select>, "" es "Sin cobrar"; al guardar se convierte en null
      metodoPago: formData.metodoPago ? (formData.metodoPago as FormaDePago) : null,
      notas: formData.notas.trim(),
      fechaHora: `${formData.fecha}T${formData.hora}:00`,
    };

    const handleSuccess = () => {
      setUserChanges({});
      onClose();
    };

    if (citaEditando) {
      onUpdate({
        ...citaEditando,
        ...datosBase,
      })
        .then(handleSuccess)
        .catch((error) => {
          const errorMsg = error instanceof Error ? error.message : String(error);
          alert(`Error al actualizar la cita: ${errorMsg}`);
        });
    } else {
      onCreate({
        ...datosBase,
        estado: "pendiente",
      })
        .then(handleSuccess)
        .catch((error) => {
          const errorMsg = error instanceof Error ? error.message : String(error);
          alert(`Error al crear la cita: ${errorMsg}`);
        });
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal">
        <div className="modal__header">
          <h3>{citaEditando ? "Editar Cita" : "Nueva Cita"}</h3>
          <button className="modal__close" onClick={onClose}>
            <X size={22} />
          </button>
        </div>

        <form className="modal__form" onSubmit={handleSubmit}>
          <div>
            <label>Identificador</label>

            <div className="modal__identifier-row">
              <input
                list="identificadores-pacientes"
                value={formData.identificador}
                onChange={(e) =>
                  setUserChanges({ ...userChanges, identificador: e.target.value })
                }
                placeholder="Ej: PAC-0001"
              />

              {!citaEditando && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleGenerarIdentificador}
                >
                  Generar nuevo
                </Button>
              )}
            </div>

            <datalist id="identificadores-pacientes">
              {identificadoresDisponibles.map((id) => (
                <option key={id} value={id} />
              ))}
            </datalist>

            <small className="modal__helper-text">
              Reutiliza un identificador existente si el paciente ya pertenece a
              esta usuaria, o genera uno nuevo para un paciente nuevo.
            </small>
          </div>

          <div>
            <label>Tipo de sesión</label>
            <select
              value={formData.tarifa}
              onChange={(e) =>
                setUserChanges({ ...userChanges, tarifa: e.target.value })
              }
            >
              {tarifas.map((t) => (
                <option key={t.id} value={t.nombre}>
                  {t.nombre}
                </option>
              ))}
            </select>
          </div>

          <div className="modal__row">
            <div>
              <label>Fecha</label>
              <input
                type="date"
                value={formData.fecha}
                onChange={(e) =>
                  setUserChanges({ ...userChanges, fecha: e.target.value })
                }
              />
            </div>

            <div>
              <label>Hora</label>
              <input
                type="time"
                value={formData.hora}
                onChange={(e) =>
                  setUserChanges({ ...userChanges, hora: e.target.value })
                }
              />
            </div>
          </div>

          <div>
            <label>Modalidad</label>
            <select
              className="modal__select"
              value={formData.sessionType}
              onChange={(e) =>
                setUserChanges({ ...userChanges, sessionType: e.target.value })
              }
            >
              <option value="Presencial">Presencial</option>
              <option value="Online">Online</option>
            </select>
          </div>

          <div>
            <label>Método de pago</label>
            <select
              className="modal__select"
              value={formData.metodoPago}
              onChange={(e) =>
                setUserChanges({ ...userChanges, metodoPago: e.target.value })
              }
            >
              <option value="">Sin cobrar</option>
              <option value="efectivo">Cobrada en efectivo</option>
              <option value="tarjeta">Cobrada con tarjeta</option>
            </select>
          </div>

          <div>
            <label>Notas</label>
            <textarea
              rows={4}
              value={formData.notas}
              onChange={(e) =>
                setUserChanges({ ...userChanges, notas: e.target.value })
              }
              placeholder="Notas de la sesión"
            />
          </div>

          <div className="modal__actions">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit">
              {citaEditando ? "Guardar cambios" : "Crear"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}