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
