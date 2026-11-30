-- Crear tabla de citas
CREATE TABLE IF NOT EXISTS citas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  usuarioId VARCHAR(255) NOT NULL,
  identificador VARCHAR(50) NOT NULL UNIQUE,
  tarifa VARCHAR(100) NOT NULL,
  precio DECIMAL(10, 2) NOT NULL,
  duracion INT NOT NULL,
  ubicacion VARCHAR(100) NOT NULL,
  sede VARCHAR(100),
  notas LONGTEXT,
  fechaHora DATETIME NOT NULL,
  estado VARCHAR(50) NOT NULL,
  googleEventId VARCHAR(255),
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Índices para búsquedas rápidas
CREATE INDEX idx_usuarioId ON citas(usuarioId);
CREATE INDEX idx_identificador ON citas(identificador);
CREATE INDEX idx_fechaHora ON citas(fechaHora);
CREATE INDEX idx_googleEventId ON citas(googleEventId);

-- Tabla para guardar tokens de Google Calendar
CREATE TABLE IF NOT EXISTS google_tokens (
  usuarioId VARCHAR(255) PRIMARY KEY,
  accessToken LONGTEXT NOT NULL,
  refreshToken LONGTEXT,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
