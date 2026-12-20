import { useEffect, useId, useRef } from "react";
import type { Cita } from "../../types";
import Button from "../common/Button";
import { claseDeEstado, tipoDeCita } from "./estadoCita";
import { getTimeFromBackendDate } from "../../utils/format";
import { estaCobrada } from "../../utils/citas";
import "./DetalleCitaDialog.css";

interface Props {
  open: boolean;
  titulo: string;
  citas: Cita[];
  onVerAgenda?: () => void; // solo en la vista Mes: abrir ese día en la vista Día
  onCerrar: () => void;
  onEditar: (cita: Cita) => void;
  onEliminar: (cita: Cita) => void;
  onCobrar: (cita: Cita) => void;
  onCancelar: (cita: Cita) => void;
}

// Detalle de un día o de una cita, con el <dialog> nativo de HTML (como ConfirmDialog).
// showModal() da gratis: Escape, el foco atrapado dentro y el resto de la página inactivo.
export default function DetalleCitaDialog({
  open,
  titulo,
  citas,
  onVerAgenda,
  onCerrar,
  onEditar,
  onEliminar,
  onCobrar,
  onCancelar,
}: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const botonCerrar = useRef<HTMLButtonElement>(null);
  const idTitulo = useId();
  // ¿Empezó la pulsación en el fondo? (ver onPointerDown)
  const pulsadoEnFondo = useRef(false);

  // Sincroniza el estado de React con el diálogo del navegador
  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      // El foco empieza en "Cerrar": no depende de qué botones haya ese día
      botonCerrar.current?.focus();
    }
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={dialogo}
      className="detalle-cita"
      aria-labelledby={idTitulo}
      // Escape dispara "cancel": se avisa al padre en lugar de cerrar por libre
      onCancel={(e) => {
        e.preventDefault();
        onCerrar();
      }}
      // El <dialog> no se cierra solo al pulsar fuera. El fondo (::backdrop) cuenta
      // como el propio <dialog>; un clic dentro del contenido tiene otro target.
      // Se mira dónde se PULSÓ y no solo dónde se soltó: si se arrastra desde dentro
      // (por ejemplo, seleccionando texto) y se suelta en el fondo, el navegador lanza
      // el click sobre el <dialog>, y eso no debe cerrarlo.
      onPointerDown={(e) => {
        pulsadoEnFondo.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (pulsadoEnFondo.current && e.target === e.currentTarget) onCerrar();
      }}
    >
      <div className="detalle-cita__caja">
        <div className="detalle-cita__cabecera">
          <div>
            <h3 id={idTitulo}>{titulo}</h3>
            <span>
              {citas.length} cita{citas.length === 1 ? "" : "s"}
            </span>
          </div>
          <div className="detalle-cita__botones">
            {onVerAgenda && (
              <Button variant="secondary" type="button" onClick={onVerAgenda}>
                Ver agenda del día
              </Button>
            )}
            <button ref={botonCerrar} type="button" className="btn btn--secondary" onClick={onCerrar}>
              Cerrar
            </button>
          </div>
        </div>

        <div className="detalle-cita__contenido">
          {citas.length === 0 ? (
            <p className="detalle-cita__vacio">No hay citas para este día.</p>
          ) : (
            <ul className="detalle-cita__lista">
              {citas.map((cita) => (
                <li key={cita.id} className="detalle-cita__item">
                  <div className="detalle-cita__datos">
                    <div
                      className={`calendar-appointment calendar-appointment--${tipoDeCita(cita)} ${claseDeEstado(cita)} detalle-cita__hora`}
                    >
                      {getTimeFromBackendDate(cita.fechaHora)}
                    </div>
                    <div>
                      <div className="detalle-cita__nombre">{cita.identificador}</div>
                      <div className="detalle-cita__meta">
                        {cita.tarifa} · {cita.ubicacion}
                      </div>
                    </div>
                  </div>

                  <div className="detalle-cita__acciones">
                    <Button variant="secondary" type="button" onClick={() => onEditar(cita)}>
                      Editar
                    </Button>
                    <Button variant="secondary" type="button" onClick={() => onEliminar(cita)}>
                      Eliminar
                    </Button>
                    {/* Cobrar: abre el modal de efectivo / tarjeta */}
                    {cita.estado !== "cancelada" && !estaCobrada(cita) && (
                      <Button variant="secondary" type="button" onClick={() => onCobrar(cita)}>
                        Cobrar
                      </Button>
                    )}
                    {/* Cancelar: cualquier cita que no esté ya cancelada, cobrada o no */}
                    {cita.estado !== "cancelada" && (
                      <Button variant="secondary" type="button" onClick={() => onCancelar(cita)}>
                        Cancelar cita
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </dialog>
  );
}
