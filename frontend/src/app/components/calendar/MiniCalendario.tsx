import { useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { MESES } from "../../utils/format";
import "./MiniCalendario.css";

interface Props {
  fecha: string; // "YYYY-MM-DD"
  onChange: (fecha: string) => void;
}

const DIAS = ["L", "M", "X", "J", "V", "S", "D"];

// "YYYY-MM-DD" <-> Date en hora local (sin pasar por UTC)
function aFecha(texto: string): Date {
  const [a, m, d] = texto.split("-").map(Number);
  return new Date(a, m - 1, d);
}
function aTexto(fecha: Date): string {
  const m = String(fecha.getMonth() + 1).padStart(2, "0");
  const d = String(fecha.getDate()).padStart(2, "0");
  return `${fecha.getFullYear()}-${m}-${d}`;
}

export default function MiniCalendario({ fecha, onChange }: Props) {
  const elegida = aFecha(fecha);
  // Mes que se está mirando (puede ser distinto al de la fecha elegida)
  const [mesVisible, setMesVisible] = useState(new Date(elegida.getFullYear(), elegida.getMonth(), 1));
  const rejilla = useRef<HTMLDivElement>(null);
  const hoy = aTexto(new Date());

  const anio = mesVisible.getFullYear();
  const mes = mesVisible.getMonth();
  const huecos = (new Date(anio, mes, 1).getDay() + 6) % 7; // lunes = 0
  const diasDelMes = new Date(anio, mes + 1, 0).getDate();

  const cambiarMes = (delta: number) => setMesVisible(new Date(anio, mes + delta, 1));

  // Flechas: mueven la fecha elegida (±1 día, ±1 semana) y el foco con ella
  const alPulsarTecla = (e: KeyboardEvent<HTMLDivElement>) => {
    const saltos: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    const salto = saltos[e.key];
    if (salto === undefined) return;
    e.preventDefault();
    const nueva = new Date(elegida.getFullYear(), elegida.getMonth(), elegida.getDate() + salto);
    onChange(aTexto(nueva));
    setMesVisible(new Date(nueva.getFullYear(), nueva.getMonth(), 1));
    // Tras el render, el día nuevo es el único con tabIndex=0: se le da el foco
    requestAnimationFrame(() => rejilla.current?.querySelector<HTMLButtonElement>('[tabindex="0"]')?.focus());
  };

  return (
    <div className="minical">
      <div className="minical__cabecera">
        <button type="button" className="minical__nav" onClick={() => cambiarMes(-1)} aria-label="Mes anterior">
          ‹
        </button>
        <span aria-live="polite">
          {MESES[mes]} {anio}
        </span>
        <button type="button" className="minical__nav" onClick={() => cambiarMes(1)} aria-label="Mes siguiente">
          ›
        </button>
      </div>

      <div className="minical__rejilla" ref={rejilla} onKeyDown={alPulsarTecla}>
        {DIAS.map((d) => (
          <span key={d} className="minical__dia-semana" aria-hidden="true">
            {d}
          </span>
        ))}
        {Array.from({ length: huecos }, (_, i) => (
          <span key={`hueco-${i}`} />
        ))}
        {Array.from({ length: diasDelMes }, (_, i) => {
          const texto = aTexto(new Date(anio, mes, i + 1));
          const esElegida = texto === fecha;
          return (
            <button
              key={texto}
              type="button"
              tabIndex={esElegida ? 0 : -1}
              aria-pressed={esElegida}
              aria-label={`${i + 1} de ${MESES[mes]}`}
              className={`minical__dia ${esElegida ? "minical__dia--elegida" : ""} ${texto === hoy ? "minical__dia--hoy" : ""}`}
              onClick={() => onChange(texto)}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}
