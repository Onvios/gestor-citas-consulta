import { X } from "lucide-react";
import type { FormaDePago } from "../../types";
import Button from "./Button";
import "./MetodoPagoModal.css";

interface Props {
  open: boolean;
  onClose: () => void;
  onSelect: (metodoPago: FormaDePago) => void; // el modal solo ofrece efectivo o tarjeta
}

export default function MetodoPagoModal({ open, onClose, onSelect }: Props) {
  if (!open) return null;

  return (
    <div className="modal-overlay">
      <div className="modal modal--metodo-pago">
        <div className="modal__header">
          <h3>Registrar cobro</h3>
          <button type="button" className="modal__close" onClick={onClose} aria-label="Cerrar" title="Cerrar">
            <X size={22} aria-hidden="true" />
          </button>
        </div>

        <div className="modal__body">
          <p>¿Cómo se ha pagado la sesión?</p>

          <div className="metodo-pago-opciones">
            <button
              type="button"
              className="metodo-pago-btn"
              onClick={() => {
                onSelect("efectivo");
                onClose();
              }}
            >
              Efectivo
            </button>

            <button
              type="button"
              className="metodo-pago-btn"
              onClick={() => {
                onSelect("tarjeta");
                onClose();
              }}
            >
              Tarjeta
            </button>
          </div>
        </div>

        <div className="modal__actions">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
        </div>
      </div>
    </div>
  );
}
