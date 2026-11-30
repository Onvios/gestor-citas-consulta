import { useState, type FormEvent } from "react";
import Button from "../components/common/Button";
import Card from "../components/common/Card";
import "./LoginPage.css";

interface Props {
  onLogin: (username: string, password: string) => boolean;
}

export default function LoginPage({ onLogin }: Props) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!username || !password) {
      setError("Debes completar usuario y contraseña.");
      return;
    }

    const success = onLogin(username.trim(), password);
    if (!success) {
      setError("Usuario o contraseña incorrectos.");
      return;
    }

    setError("");
  };

  return (
    <div className="login-page">
      <Card>
        <div className="login-card">
          <h2>Iniciar sesión</h2>
          <p>Introduce tu usuario y contraseña para ver solo tus ingresos y citas.</p>

          <form className="login-form" onSubmit={handleSubmit}>
            <label>
              Usuario
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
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

            <Button type="submit">Iniciar sesión</Button>
          </form>
        </div>
      </Card>
    </div>
  );
}
