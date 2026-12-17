import { describe, it, expect } from "vitest";
import { estaCobrada, horasOcupadas } from "./citas";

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
