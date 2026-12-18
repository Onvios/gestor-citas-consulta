import type { Cita } from "../../types";
import { estaCobrada } from "../../utils/citas";

// Presentación de una cita, compartida por la vista Mes y la vista Día.

// Texto del estado para lectores de pantalla (el color solo se ve; esto se oye).
// El estado manda sobre la modalidad. "" = pendiente, no hace falta decir nada.
export function textoDeEstado(cita: Cita): string {
  if (cita.estado === "cancelada") return "Cancelada";
  if (cita.estado === "realizadas") return estaCobrada(cita) ? "Realizada y cobrada" : "Sin cobrar";
  return "";
}

// Clase CSS según el estado de la cita (el color base lo pone la modalidad: presencial u online).
export function claseDeEstado(cita: Cita): string {
  if (cita.estado === "cancelada") return "calendar-appointment--cancelada";
  if (cita.estado === "realizadas") {
    return estaCobrada(cita) ? "calendar-appointment--realizadas" : "calendar-appointment--sin-pago";
  }
  return "";
}

export function tipoDeCita(cita: Cita): "online" | "presencial" {
  return cita.ubicacion.toLowerCase() === "online" ? "online" : "presencial";
}
