import { useEffect, useState } from "react";
import { iniciarSesion, cerrarSesion, obtenerUsuarioActual, type Usuario } from "../utils/authApi";

// Sesión de la usuaria. La sesión real la guarda el servidor en una cookie httpOnly;
// aquí solo sabemos quién es y si todavía estamos preguntándolo.
export function useSesion() {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  // true mientras preguntamos al servidor si ya hay sesión, para no enseñar el login un instante
  const [comprobandoSesion, setComprobandoSesion] = useState(true);

  // Al arrancar: ¿hay una sesión abierta? (la cookie viaja sola en la petición)
  useEffect(() => {
    obtenerUsuarioActual()
      .then((u) => setUsuario(u))
      .catch((error) => console.warn("No se pudo comprobar la sesión:", error))
      .finally(() => setComprobandoSesion(false));
  }, []);

  // Si el servidor rechaza el login, iniciarSesion lanza un Error y LoginPage muestra el mensaje
  const login = async (email: string, password: string) => {
    setUsuario(await iniciarSesion(email, password));
  };

  const logout = async () => {
    try {
      await cerrarSesion(); // el servidor borra la cookie
    } catch (error) {
      console.warn("Error al cerrar sesión en el servidor:", error);
    }
    // No hace falta vaciar citas, tarifas...: viven en AreaPrivada, que se desmonta
    setUsuario(null);
  };

  return { usuario, comprobandoSesion, login, logout };
}
