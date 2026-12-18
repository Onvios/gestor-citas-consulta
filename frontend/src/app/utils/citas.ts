import type { Cita } from "../types";
import { getDateFromBackendDate, getTimeFromBackendDate } from "./format";

// Única definición de "cita cobrada" para toda la app (ingresos, análisis, calendario).
// Una cita está cobrada si tiene método de pago y no está cancelada.
export function estaCobrada(cita: Pick<Cita, "metodoPago" | "estado">): boolean {
  return cita.metodoPago != null && cita.estado !== "cancelada";
}

// Horas ("HH:MM") en las que ya empieza una cita no cancelada el día `fecha` ("YYYY-MM-DD").
// Solo compara la hora de inicio, no las duraciones (decisión de diseño: simple y sin falsos avisos).
// `excluirId`: la cita que se está editando, para que su propia hora no salga como ocupada.
export function horasOcupadas(
  citas: Pick<Cita, "id" | "fechaHora" | "estado">[],
  fecha: string,
  excluirId?: number
): Set<string> {
  const ocupadas = new Set<string>();
  for (const cita of citas) {
    if (cita.id === excluirId || cita.estado === "cancelada") continue;
    if (getDateFromBackendDate(cita.fechaHora) !== fecha) continue;
    ocupadas.add(getTimeFromBackendDate(cita.fechaHora));
  }
  return ocupadas;
}

// Agenda de un día para la vista Día: una franja por hora ("HH:00") con las citas que empiezan en ella.
// Por defecto de 09:00 a 20:00; si hay citas fuera de ese horario, el rango se amplía para que no se pierdan.
export function agendaDelDia<T extends Pick<Cita, "id" | "fechaHora">>(
  citas: T[],
  fecha: string
): { hora: string; citas: T[] }[] {
  const delDia = citas
    .filter((c) => getDateFromBackendDate(c.fechaHora) === fecha)
    .sort((a, b) => getTimeFromBackendDate(a.fechaHora).localeCompare(getTimeFromBackendDate(b.fechaHora)));

  const horaDe = (c: T) => Number(getTimeFromBackendDate(c.fechaHora).slice(0, 2));
  let inicio = 9;
  let fin = 20;
  for (const c of delDia) {
    inicio = Math.min(inicio, horaDe(c));
    fin = Math.max(fin, horaDe(c));
  }

  const franjas: { hora: string; citas: T[] }[] = [];
  for (let h = inicio; h <= fin; h += 1) {
    franjas.push({ hora: `${String(h).padStart(2, "0")}:00`, citas: delDia.filter((c) => horaDe(c) === h) });
  }
  return franjas;
}
