import type { ReactNode } from "react";
import "./SectionHeader.css";

interface Props {
  title: string;
  subtitle: string;
  action?: ReactNode;
}

export default function SectionHeader({ title, subtitle, action }: Props) {
  return (
    <div className="section-header">
      <div>
        <h2>{title}</h2>
        <p>{subtitle}</p>
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}