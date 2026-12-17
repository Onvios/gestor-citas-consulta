import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import "./ConfirmDialog.css";

interface Props {
  open: boolean;
  titulo: string;
  children: ReactNode; // qué va a pasar si se confirma
  textoConfirmar: string;
  textoVolver?: string;
  peligro?: boolean; // acción destructiva: botón de confirmar en terracota
  onConfirmar: () => void;
  onCancelar: () => void;
}

// Confirmación propia en lugar de window.confirm, con el <dialog> nativo de HTML.
// showModal() ya da gratis: el foco no sale del diálogo, Escape lo cierra
// y el resto de la página queda inactivo detrás.
export default function ConfirmDialog({
  open,
  titulo,
  children,
  textoConfirmar,
  textoVolver = "Volver",
  peligro = false,
  onConfirmar,
  onCancelar,
}: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);

  // Sincroniza el estado de React con el diálogo del navegador
  // (no hay setState aquí: solo se llama a la API del DOM)
  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={dialogo}
      className="confirm"
      aria-labelledby="confirm-titulo"
      aria-describedby="confirm-texto"
      // Escape dispara "cancel": se avisa al padre en lugar de cerrar por libre
      onCancel={(e) => {
        e.preventDefault();
        onCancelar();
      }}
    >
      <h3 id="confirm-titulo" className="confirm__titulo">
        {titulo}
      </h3>
      <div id="confirm-texto" className="confirm__texto">
        {children}
      </div>
      <div className="confirm__acciones">
        {/* autoFocus en "Volver": si alguien pulsa Enter sin leer, no pasa nada irreversible */}
        <button type="button" className="btn btn--secondary" autoFocus onClick={onCancelar}>
          {textoVolver}
        </button>
        <button
          type="button"
          className={`btn ${peligro ? "confirm__peligro" : "btn--primary"}`}
          onClick={onConfirmar}
        >
          {textoConfirmar}
        </button>
      </div>
    </dialog>
  );
}
