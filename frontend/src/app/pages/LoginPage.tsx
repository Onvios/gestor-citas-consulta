import { useState, type FormEvent } from "react";
import Button from "../components/common/Button";
import Card from "../components/common/Card";
import "./LoginPage.css";

interface Props {
  // Lanza un Error con el mensaje del servidor si el login falla
  onLogin: (email: string, password: string) => Promise<void>;
}

export default function LoginPage({ onLogin }: Props) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!email || !password) {
      setError("Debes completar email y contraseña.");
      return;
    }

    setEnviando(true);
    setError("");
    try {
      await onLogin(email.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo iniciar sesión.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="login-page">
      <Card>
        <div className="login-card">
          <h2>Iniciar sesión</h2>
          <p>Introduce tu email y contraseña para ver solo tus ingresos y citas.</p>

          <form className="login-form" onSubmit={handleSubmit}>
            <label>
              Email
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="login-input"
                autoComplete="username"
              />
            </label>

            <label>
              Contraseña
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="login-input"
                autoComplete="current-password"
              />
            </label>

            {error && <div className="login-error">{error}</div>}

            <Button type="submit" disabled={enviando}>
              {enviando ? "Entrando..." : "Iniciar sesión"}
            </Button>
          </form>
        </div>
      </Card>
    </div>
  );
}
