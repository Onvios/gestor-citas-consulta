export type EstadoCita = "realizadas" | "cancelada" | "pendiente";
// Forma en que se ha pagado algo. Un gasto siempre está pagado; una cita puede no estarlo.
export type FormaDePago = "efectivo" | "tarjeta";
export type MetodoPago = FormaDePago | "sin pagar";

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
  metodoPago: FormaDePago;
  fecha: string;
  notas?: string;
  nif?: string | null; // la API devuelve null cuando no hay NIF
  iva?: number;
  irpf?: number;
}