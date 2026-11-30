import type { Paciente } from "../types";

export function generarIdentificadorPaciente(
  pacientes: Paciente[],
  usuarioId: string
) {
  const pacientesUsuario = pacientes.filter((p) => p.usuarioId === usuarioId);

  const numeros = pacientesUsuario
    .map((paciente) => {
      const match = paciente.identificador.match(/^PAC-(\d+)$/);
      return match ? Number(match[1]) : 0;
    })
    .filter((n) => !Number.isNaN(n));

  const ultimo = numeros.length ? Math.max(...numeros) : 0;
  const siguiente = ultimo + 1;

  return `PAC-${String(siguiente).padStart(4, "0")}`;
}