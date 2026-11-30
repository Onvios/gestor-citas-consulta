import { useState, useEffect, useMemo } from "react";
import { X } from "lucide-react";
import type { Tarifa } from "../../types";
import Button from "../common/Button";
import "./TarifaModal.css";

interface Props {
  open: boolean;
  onClose: () => void;
  onCreate: (tarifa: Omit<Tarifa, "id">) => Promise<void>;
  onUpdate: (tarifa: Tarifa) => Promise<void>;
  tarifaEditando: Tarifa | null;
}

export default function TarifaModal({
  open,
  onClose,
  onCreate,
  onUpdate,
  tarifaEditando,
}: Props) {
  const initialFormData = useMemo(() => {
    if (tarifaEditando) {
      return {
        nombre: tarifaEditando.nombre,
        precio: tarifaEditando.precio,
        duracion: tarifaEditando.duracion,
      };
    }
    return { nombre: "", precio: 0, duracion: 60 };
  }, [tarifaEditando]);

  const [formData, setFormData] = useState(initialFormData);

  useEffect(() => {
    setFormData(initialFormData);
  }, [initialFormData]);

  const handleSubmit = () => {
    if (!formData.nombre.trim()) return;

    const handleSuccess = () => {
      handleClose();
    };

    const handleError = () => {
      alert("Error al guardar la tarifa. Intenta de nuevo.");
    };

    if (tarifaEditando) {
      onUpdate({
        ...tarifaEditando,
        ...formData,
      }).then(handleSuccess).catch(handleError);
    } else {
      onCreate(formData).then(handleSuccess).catch(handleError);
    }
  };

  const handleClose = () => {
    setFormData({ nombre: "", precio: 0, duracion: 60 });
    onClose();
  };

  if (!open) return null;

  return (
    <div className="modal-overlay">
      <div className="modal-content">
        <div className="modal-header">
          <h3>{tarifaEditando ? "Editar Tarifa" : "Nueva Tarifa"}</h3>
          <button className="modal-close" onClick={handleClose}>
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          <label>
            Nombre de la Tarifa *
            <input
              type="text"
              value={formData.nombre}
              onChange={(e) =>
                setFormData({ ...formData, nombre: e.target.value })
              }
              className="modal-input"
              placeholder="Ej: Sesión Individual"
            />
          </label>

          <label>
            Precio (€) *
            <input
              type="number"
              value={formData.precio}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  precio: Math.max(0, Number(e.target.value)),
                })
              }
              className="modal-input"
              min="0"
              step="5"
            />
          </label>

          <label>
            Duración (minutos) *
            <input
              type="number"
              value={formData.duracion}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  duracion: Math.max(15, Number(e.target.value)),
                })
              }
              className="modal-input"
              min="15"
              step="15"
            />
          </label>
        </div>

        <div className="modal-footer">
          <Button variant="secondary" onClick={handleClose}>
            Cancelar
          </Button>
          <Button onClick={handleSubmit}>
            {tarifaEditando ? "Guardar cambios" : "Crear"}
          </Button>
        </div>
      </div>
    </div>
  );
}
