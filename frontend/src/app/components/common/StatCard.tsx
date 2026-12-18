import type { ReactNode } from "react";
import Card from "./Card";
import "./StatCard.css";

interface Props {
  title: string;
  value: string;
  icon?: ReactNode;
  nota?: string; // línea pequeña bajo la cifra (p. ej. "3 sesiones")
  tono?: "normal" | "aviso"; // "aviso": cifra en terracota, para lo que pide atención
}

export default function StatCard({ title, value, nota, tono = "normal" }: Props) {
  return (
    <Card>
      <div className="stat-card">
        <div>
          <p className="stat-card__title">{title}</p>
          <h3 className={`stat-card__value${tono === "aviso" ? " stat-card__value--aviso" : ""}`}>{value}</h3>
          {nota && <p className="stat-card__nota">{nota}</p>}
        </div>
      </div>
    </Card>
  );
}