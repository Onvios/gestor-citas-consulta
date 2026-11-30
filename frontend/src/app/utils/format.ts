// Extrae solo la hora de una fecha en formato "YYYY-MM-DD HH:MM:SS" o "YYYY-MM-DDTHH:MM:SS"
// SIN usar new Date() para evitar interpretación como UTC
export function getTimeFromBackendDate(dateString: string): string {
  if (!dateString) return "00:00";

  // Formato MySQL: "2024-04-29 14:00:00"
  if (/^\d{4}-\d{2}-\d{2}\s\d{2}:\d{2}:\d{2}$/.test(dateString)) {
    const timePart = dateString.split(" ")[1];
    return timePart.substring(0, 5); // "14:00"
  }

  // Formato ISO: "2024-04-29T14:00:00"
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(dateString)) {
    const timePart = dateString.split("T")[1];
    return timePart.substring(0, 5); // "14:00"
  }

  // Fallback: usar new Date solo si es necesario
  const hours = String(new Date(dateString).getHours()).padStart(2, "0");
  const minutes = String(new Date(dateString).getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

// Extrae solo la fecha de una fecha en formato "YYYY-MM-DD HH:MM:SS" o "YYYY-MM-DDTHH:MM:SS"
export function getDateFromBackendDate(dateString: string): string {
  if (!dateString) return "";

  // Ambos formatos empiezan con YYYY-MM-DD
  return dateString.substring(0, 10);
}

// Parsea fechas del backend sin interpretar como UTC
// Soporta formatos: "YYYY-MM-DD HH:MM:SS" y "YYYY-MM-DDTHH:MM:SS"
export function parseBackendDate(dateString: string): Date {
  if (!dateString) return new Date();

  // Formato MySQL: "2024-04-29 14:00:00"
  if (/^\d{4}-\d{2}-\d{2}\s\d{2}:\d{2}:\d{2}$/.test(dateString)) {
    const [datePart, timePart] = dateString.split(" ");
    const [year, month, day] = datePart.split("-").map(Number);
    const [hours, minutes, seconds] = timePart.split(":").map(Number);
    return new Date(year, month - 1, day, hours, minutes, seconds);
  }

  // Formato ISO sin zona horaria: "2024-04-29T14:00:00"
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(dateString)) {
    const [datePart, timePart] = dateString.split("T");
    const [year, month, day] = datePart.split("-").map(Number);
    const [hours, minutes, seconds] = timePart.split(":").map(Number);
    return new Date(year, month - 1, day, hours, minutes, seconds);
  }

  // Para otros formatos (con zona horaria), usar Date normalmente
  return new Date(dateString);
}

export function formatCurrency(value: number) {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "EUR",
  }).format(value);
}

export function formatDate(dateLike: string) {
  return new Intl.DateTimeFormat("es-ES", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(parseBackendDate(dateLike));
}

export const MESES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];