import type { Cita } from "../../types";
import { agendaDelDia } from "../../utils/citas";
import { getTimeFromBackendDate } from "../../utils/format";
import { claseDeEstado, tipoDeCita } from "./estadoCita";
import EstadoOculto from "./EstadoOculto";
import "./AgendaDia.css";

interface Props {
  fecha: string; // "YYYY-MM-DD"
  titulo: string; // "Viernes, 18 de diciembre": nombre de la lista para lectores de pantalla
  citas: Cita[];
  onAbrirCita: (cita: Cita) => void;
}

// Vista Día: una fila por hora con las citas que empiezan en ella.
// Cada cita es un <button>: se abre con ratón y con teclado.
export default function AgendaDia({ fecha, titulo, citas, onAbrirCita }: Props) {
  const franjas = agendaDelDia(citas, fecha);
  const total = franjas.reduce((n, f) => n + f.citas.length, 0);

  return (
    <section className="agenda" aria-label={`Agenda del ${titulo}`}>
      {total === 0 && <p className="agenda__vacia">No hay citas este día.</p>}
      <ol className="agenda__franjas">
        {franjas.map((franja) => (
          <li key={franja.hora} className="agenda__franja">
            <span className="agenda__hora">{franja.hora}</span>
            <div className="agenda__citas">
              {franja.citas.map((cita) => {
                const tipo = tipoDeCita(cita);
                return (
                  <button
                    key={cita.id}
                    type="button"
                    className={`calendar-appointment calendar-appointment--${tipo} ${claseDeEstado(cita)} agenda__cita`}
                    onClick={() => onAbrirCita(cita)}
                  >
                    <span className="calendar-appointment__title">
                      <EstadoOculto cita={cita} />
                      {cita.identificador}
                    </span>
                    <span className="calendar-appointment__meta">
                      {getTimeFromBackendDate(cita.fechaHora)} · {tipo === "online" ? "Online" : "Presencial"} ·{" "}
                      {cita.tarifa}
                    </span>
                  </button>
                );
              })}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
