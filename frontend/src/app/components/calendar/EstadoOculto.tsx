import type { Cita } from "../../types";
import { textoDeEstado } from "./estadoCita";

// Dice el estado de la cita solo a los lectores de pantalla.
export default function EstadoOculto({ cita }: { cita: Cita }) {
  const texto = textoDeEstado(cita);
  return texto ? <span className="sr-only">{texto}: </span> : null;
}
