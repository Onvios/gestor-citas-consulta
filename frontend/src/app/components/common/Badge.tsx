import type { ReactNode } from "react";
import "./Badge.css";

interface Props {
  children: ReactNode;
  variant?: "centro" | "norte" | "online" | "presencial" | "success" | "warning";
}

export default function Badge({ children, variant = "centro" }: Props) {
  return <span className={`badge badge--${variant}`}>{children}</span>;
}