import { useEffect, useId, useRef } from "react";
import type { Cita } from "../../types";
import { tipoDeCita } from "./estadoCita";
import { formatCurrency, getTimeFromBackendDate } from "../../utils/format";
import { estaCobrada, importe } from "../../utils/citas";
import "./DetalleCitaDialog.css";

interface Props {
  open: boolean;
  titulo: string;
  subtitulo?: string; // p. ej. "2 citas"; se omite cuando el detalle es de una sola cita
  citas: Cita[];
  onVerAgenda?: () => void; // solo en la vista Mes: abrir ese día en la vista Día
  onCerrar: () => void;
  onEditar: (cita: Cita) => void;
  onEliminar: (cita: Cita) => void;
  onCobrar: (cita: Cita) => void;
  onCancelar: (cita: Cita) => void;
}

// Estado en texto (el color de la franja solo se ve; esto se lee).
// "tono" elige el color de la etiqueta en DetalleCitaDialog.css.
function etiquetaDeEstado(cita: Cita): { texto: string; tono: "aviso" | "neutro" | "suave" } {
  if (cita.estado === "cancelada") return { texto: "Cancelada", tono: "neutro" };
  if (estaCobrada(cita)) return { texto: cita.metodoPago === "tarjeta" ? "Cobrada con tarjeta" : "Cobrada en efectivo", tono: "suave" };
  if (cita.estado === "realizadas") return { texto: "Sin cobrar", tono: "aviso" };
  return { texto: "Pendiente", tono: "suave" };
}

// Color de la franja izquierda: el mismo código que en el calendario (el estado manda sobre la modalidad)
function claseDeFranja(cita: Cita): string {
  if (cita.estado === "cancelada") return "detalle-cita__item--cancelada";
  if (cita.estado === "realizadas") {
    return estaCobrada(cita) ? "detalle-cita__item--cobrada" : "detalle-cita__item--sin-cobrar";
  }
  return `detalle-cita__item--${tipoDeCita(cita)}`;
}

// Detalle de un día o de una cita, con el <dialog> nativo de HTML (como ConfirmDialog).
// showModal() da gratis: Escape, el foco atrapado dentro y el resto de la página inactivo.
export default function DetalleCitaDialog({
  open,
  titulo,
  subtitulo,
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
        <header className="detalle-cita__cabecera">
          <div>
            <h3 id={idTitulo}>{titulo}</h3>
            {subtitulo && <p className="detalle-cita__subtitulo">{subtitulo}</p>}
          </div>
          <div className="detalle-cita__botones">
            {onVerAgenda && (
              <button type="button" className="btn btn--secondary detalle-cita__btn" onClick={onVerAgenda}>
                Ver agenda del día
              </button>
            )}
            <button ref={botonCerrar} type="button" className="btn btn--secondary detalle-cita__btn" onClick={onCerrar}>
              Cerrar
            </button>
          </div>
        </header>

        <div className="detalle-cita__contenido">
          {citas.length === 0 ? (
            <p className="detalle-cita__vacio">No hay citas para este día.</p>
          ) : (
            <ul className="detalle-cita__lista">
              {citas.map((cita) => {
                const cancelada = cita.estado === "cancelada";
                const cobrable = !cancelada && !estaCobrada(cita);
                const estado = etiquetaDeEstado(cita);
                return (
                  <li key={cita.id} className={`detalle-cita__item ${claseDeFranja(cita)}`}>
                    <div className="detalle-cita__resumen">
                      <span className="detalle-cita__hora">{getTimeFromBackendDate(cita.fechaHora)}</span>
                      <div className="detalle-cita__datos">
                        <span className={`detalle-cita__nombre${cancelada ? " detalle-cita__nombre--cancelada" : ""}`}>
                          {cita.identificador}
                        </span>
                        <span className="detalle-cita__meta">
                          {cita.tarifa} · {cita.ubicacion} · {formatCurrency(importe(cita.precio))}
                        </span>
                      </div>
                      <span className={`detalle-cita__estado detalle-cita__estado--${estado.tono}`}>{estado.texto}</span>
                    </div>

                    <div className="detalle-cita__acciones">
                      {/* Cobrar va primero y destacado: es lo que pide acción */}
                      {cobrable && (
                        <button type="button" className="btn btn--primary detalle-cita__btn" onClick={() => onCobrar(cita)}>
                          Cobrar
                        </button>
                      )}
                      <button type="button" className="btn btn--secondary detalle-cita__btn" onClick={() => onEditar(cita)}>
                        Editar
                      </button>
                      {!cancelada && (
                        <button type="button" className="btn btn--secondary detalle-cita__btn" onClick={() => onCancelar(cita)}>
                          Cancelar cita
                        </button>
                      )}
                      {/* Eliminar, apartado y sin relleno: es la acción que menos se usa y la única irreversible */}
                      <button type="button" className="detalle-cita__eliminar" onClick={() => onEliminar(cita)}>
                        Eliminar
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </dialog>
  );
}
