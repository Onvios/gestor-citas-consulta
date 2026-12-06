import type { Cita } from "../types";

// Única definición de "cita cobrada" para toda la app (ingresos, análisis, calendario).
// Una cita está cobrada si tiene método de pago y no está cancelada.
export function estaCobrada(cita: Pick<Cita, "metodoPago" | "estado">): boolean {
  return cita.metodoPago != null && cita.estado !== "cancelada";
}
