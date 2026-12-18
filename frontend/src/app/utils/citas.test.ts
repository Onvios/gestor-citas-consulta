import { describe, it, expect } from "vitest";
import { agendaDelDia, estaCobrada, horasOcupadas } from "./citas";

describe("estaCobrada", () => {
  it("una cita con método de pago está cobrada", () => {
    expect(estaCobrada({ metodoPago: "efectivo", estado: "realizadas" })).toBe(true);
    expect(estaCobrada({ metodoPago: "tarjeta", estado: "pendiente" })).toBe(true);
  });

  it("sin método de pago (null) no está cobrada", () => {
    expect(estaCobrada({ metodoPago: null, estado: "realizadas" })).toBe(false);
  });

  it("una cita cancelada nunca cuenta como cobrada, aunque tenga método de pago", () => {
    expect(estaCobrada({ metodoPago: "tarjeta", estado: "cancelada" })).toBe(false);
  });
});

describe("horasOcupadas", () => {
  const citas = [
    { id: 1, fechaHora: "2026-12-17T10:00:00", estado: "pendiente" as const },
    { id: 2, fechaHora: "2026-12-17 12:00:00", estado: "realizadas" as const }, // formato MySQL
    { id: 3, fechaHora: "2026-12-17T16:00:00", estado: "cancelada" as const },
    { id: 4, fechaHora: "2026-12-18T10:00:00", estado: "pendiente" as const },
  ];

  it("devuelve la hora de inicio de las citas de ese día, en los dos formatos de fecha", () => {
    expect(horasOcupadas(citas, "2026-12-17")).toEqual(new Set(["10:00", "12:00"]));
  });

  it("una cita cancelada deja su hora libre", () => {
    expect(horasOcupadas(citas, "2026-12-17").has("16:00")).toBe(false);
  });

  it("no mezcla días distintos", () => {
    expect(horasOcupadas(citas, "2026-12-18")).toEqual(new Set(["10:00"]));
    expect(horasOcupadas(citas, "2026-12-19").size).toBe(0);
  });

  it("al editar, la propia cita no ocupa su hora", () => {
    expect(horasOcupadas(citas, "2026-12-17", 1)).toEqual(new Set(["12:00"]));
  });
});

describe("agendaDelDia", () => {
  const cita = (id: number, fechaHora: string, estado: "pendiente" | "cancelada" = "pendiente") => ({ id, fechaHora, estado });

  it("sin citas devuelve las franjas de 09:00 a 20:00 vacías", () => {
    const agenda = agendaDelDia([], "2026-12-18");
    expect(agenda.map((f) => f.hora)).toEqual([
      "09:00", "10:00", "11:00", "12:00", "13:00", "14:00",
      "15:00", "16:00", "17:00", "18:00", "19:00", "20:00",
    ]);
    expect(agenda.every((f) => f.citas.length === 0)).toBe(true);
  });

  it("cada cita va a la franja de su hora y dentro de ella se ordenan por minuto", () => {
    const agenda = agendaDelDia(
      [cita(1, "2026-12-18T10:45:00"), cita(2, "2026-12-18 10:15:00"), cita(3, "2026-12-18T12:00:00")],
      "2026-12-18"
    );
    expect(agenda.find((f) => f.hora === "10:00")?.citas.map((c) => c.id)).toEqual([2, 1]);
    expect(agenda.find((f) => f.hora === "12:00")?.citas.map((c) => c.id)).toEqual([3]);
  });

  it("ignora las citas de otros días", () => {
    const agenda = agendaDelDia([cita(1, "2026-12-19T10:00:00")], "2026-12-18");
    expect(agenda).toHaveLength(12);
    expect(agenda.every((f) => f.citas.length === 0)).toBe(true);
  });

  it("una cita fuera del horario amplía las franjas para que no desaparezca", () => {
    const agenda = agendaDelDia([cita(1, "2026-12-18T08:00:00"), cita(2, "2026-12-18T21:30:00")], "2026-12-18");
    expect(agenda[0]).toEqual({ hora: "08:00", citas: [expect.objectContaining({ id: 1 })] });
    expect(agenda[agenda.length - 1].hora).toBe("21:00");
    expect(agenda[agenda.length - 1].citas.map((c) => c.id)).toEqual([2]);
  });

  it("las canceladas también salen (se ven tachadas)", () => {
    const agenda = agendaDelDia([cita(1, "2026-12-18T11:00:00", "cancelada")], "2026-12-18");
    expect(agenda.find((f) => f.hora === "11:00")?.citas).toHaveLength(1);
  });
});
