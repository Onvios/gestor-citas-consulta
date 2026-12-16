import LoginPage from "./pages/LoginPage";
import AreaPrivada from "./AreaPrivada";
import { useSesion } from "./hooks/useSesion";

// Punto de entrada: decide qué se ve según la sesión.
// Todo lo demás vive en AreaPrivada y en los hooks de src/app/hooks.
export default function App() {
  const { usuario, comprobandoSesion, login, logout } = useSesion();

  if (comprobandoSesion) {
    return <div className="app-loading">Cargando...</div>;
  }

  if (!usuario) {
    return <LoginPage onLogin={login} />;
  }

  // key={usuario.id}: con cada sesión AreaPrivada se crea de cero, así que nunca
  // pueden quedar en pantalla datos de la usuaria anterior
  return <AreaPrivada key={usuario.id} usuario={usuario} onLogout={logout} />;
}
