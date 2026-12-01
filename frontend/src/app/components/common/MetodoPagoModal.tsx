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
          <h3>¿Cómo se realizó el pago?</h3>
          <button className="modal__close" onClick={onClose}>
            <X size={22} />
          </button>
        </div>

        <div className="modal__body">
          <p>Selecciona el método de pago utilizado:</p>
          
          <div className="metodo-pago-opciones">
            <button
              className="metodo-pago-btn metodo-pago-btn--efectivo"
              onClick={() => {
                onSelect("efectivo");
                onClose();
              }}
            >
              💵 Efectivo
            </button>
            
            <button
              className="metodo-pago-btn metodo-pago-btn--tarjeta"
              onClick={() => {
                onSelect("tarjeta");
                onClose();
              }}
            >
              💳 Tarjeta de Crédito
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
