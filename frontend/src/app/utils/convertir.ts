import type { Cita, Paciente, Tarifa } from "../types";
import type { CitaAPI, PacienteAPI, TarifaAPI } from "./citasApi";

// Conversiones de lo que devuelve la API a los tipos de la app.
// MySQL devuelve los DECIMAL como texto: por eso los Number().

export function convertirCita(c: CitaAPI): Cita {
  return {
    id: c.id,
    usuarioId: c.usuarioId,
    pacienteId: c.pacienteId,
    identificador: c.identificador,
    tarifa: c.tarifa,
    precio: Number(c.precio),
    duracion: Number(c.duracion),
    ubicacion: c.ubicacion,
    sede: c.sede,
    notas: c.notas,
    fechaHora: c.fechaHora,
    estado: c.estado,
    metodoPago: c.metodoPago ?? null,
    googleEventId: c.googleEventId,
  };
}

export function convertirPaciente(p: PacienteAPI): Paciente {
  return {
    id: p.id,
    usuarioId: p.usuarioId,
    identificador: p.identificador,
    createdAt: p.createdAt || new Date().toISOString(),
  };
}

export function convertirTarifa(t: TarifaAPI): Tarifa {
  return {
    id: t.id,
    nombre: t.nombre,
    precio: Number(t.precio),
    duracion: Number(t.duracion),
  };
}
