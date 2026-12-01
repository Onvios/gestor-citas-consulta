import { NavLink } from "react-router-dom";
import { CalendarDays, DollarSign, TrendingDown, BarChart3, Settings, LogOut } from "lucide-react";
import "./Sidebar.css";

interface Props {
  currentUser?: {
    nombre: string;
    sede: string | null;
  };
  onLogout?: () => void;
}

export default function Sidebar({ currentUser, onLogout }: Props) {
  const items = [
    { to: "/", label: "Calendario", icon: CalendarDays },
    { to: "/ingresos", label: "Ingresos", icon: DollarSign },
    { to: "/gastos", label: "Gastos", icon: TrendingDown },
    { to: "/reportes", label: "Análisis", icon: BarChart3 },
    { to: "/ajustes", label: "Ajustes", icon: Settings },
  ];

  return (
    <aside className="sidebar">
      <div className="sidebar__brand">
        <h1>Gestor de Citas</h1>
        <p>Gestión de Consultas</p>
      </div>

      <nav className="sidebar__nav">
        {items.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `sidebar__link ${isActive ? "sidebar__link--active" : ""}`
            }
          >
            <Icon size={20} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      {currentUser && (
        <div className="sidebar__footer">
          <div className="sidebar__user">
            <strong>{currentUser.nombre}</strong>
            {currentUser.sede && <span>{currentUser.sede}</span>}
          </div>
          {onLogout && (
            <button className="sidebar__logout" onClick={onLogout}>
              <LogOut size={16} /> Salir
            </button>
          )}
        </div>
      )}
    </aside>
  );
}