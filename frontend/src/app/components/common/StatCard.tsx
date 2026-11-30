import type { ReactNode } from "react";
import Card from "./Card";
import "./StatCard.css";

interface Props {
  title: string;
  value: string;
  icon?: ReactNode;
}

export default function StatCard({ title, value }: Props) {
  return (
    <Card>
      <div className="stat-card">
        <div>
          <p className="stat-card__title">{title}</p>
          <h3 className="stat-card__value">{value}</h3>
        </div>
      </div>
    </Card>
  );
}