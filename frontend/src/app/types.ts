export type EstadoCita = "realizadas" | "cancelada" | "pendiente";
export type MetodoPago = "efectivo" | "tarjeta" | "sin pagar";

export interface Tarifa {
  id: number;
  nombre: string;
  precio: number;
  duracion: number;
}

export interface Ubicacion {
  id: number;
  nombre: string;
  descripcion: string;
}

export interface Paciente {
  id: number;
  usuarioId: string;
  identificador: string;
  createdAt: string;
}

export interface Cita {
  id: number;
  usuarioId: string;
  pacienteId?: number;
  identificador: string;
  tarifa: string;
  precio: number;
  duracion: number;
  ubicacion: string;
  sede: string;
  estado: EstadoCita;
  notas: string;
  fechaHora: string;
  metodoPago?: MetodoPago;
  googleEventId?: string;
}

export interface Gasto {
  id: number;
  usuarioId: string;
  concepto: string;
  monto: number;
  metodoPago: MetodoPago;
  fecha: string;
  notas?: string;
  nif?: string;
  iva?: number;
  irpf?: number;
}