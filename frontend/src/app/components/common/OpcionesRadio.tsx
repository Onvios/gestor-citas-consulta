import type { ReactNode } from "react";
import "./OpcionesRadio.css";

export interface Opcion {
  valor: string;
  contenido: ReactNode;
  deshabilitada?: boolean;
  textoOculto?: string; // texto extra solo para lectores de pantalla (p. ej. "ocupada")
}

interface Props {
  nombre: string; // atributo name: agrupa los radios
  etiqueta: string; // nombre del grupo para lectores de pantalla
  opciones: Opcion[];
  valor: string;
  onChange: (valor: string) => void;
  variante: "segmentado" | "tarjetas" | "rejilla";
}

// Grupo de opciones de una sola elección hecho con <input type="radio"> reales.
// Así el teclado funciona sin código extra: Tab entra en el grupo y las flechas
// cambian de opción, como en cualquier formulario nativo.
export default function OpcionesRadio({ nombre, etiqueta, opciones, valor, onChange, variante }: Props) {
  return (
    <div role="radiogroup" aria-label={etiqueta} className={`opciones opciones--${variante}`}>
      {opciones.map((op) => (
        <label key={op.valor} className="opciones__item">
          <input
            type="radio"
            className="sr-only"
            name={nombre}
            value={op.valor}
            checked={valor === op.valor}
            disabled={op.deshabilitada}
            onChange={() => onChange(op.valor)}
          />
          <span className="opciones__caja">
            {op.contenido}
            {op.textoOculto && <span className="sr-only"> ({op.textoOculto})</span>}
          </span>
        </label>
      ))}
    </div>
  );
}
