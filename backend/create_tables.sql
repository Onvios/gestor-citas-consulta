-- Crear tabla de citas
CREATE TABLE IF NOT EXISTS citas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  usuarioId VARCHAR(255) NOT NULL,
  pacienteId INT,
  identificador VARCHAR(50) NOT NULL,
  tarifa VARCHAR(100) NOT NULL,
  precio DECIMAL(10, 2) NOT NULL,
  duracion INT NOT NULL,
  ubicacion VARCHAR(100) NOT NULL,
  sede VARCHAR(100),
  metodoPago VARCHAR(50) DEFAULT NULL, -- 'efectivo' | 'tarjeta' | NULL (sin cobrar)
  notas LONGTEXT,
  fechaHora DATETIME NOT NULL,
  estado VARCHAR(50) NOT NULL,
  googleEventId VARCHAR(255),
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_usuarioId (usuarioId),
  INDEX idx_pacienteId (pacienteId),
  INDEX idx_identificador (identificador),
  INDEX idx_fechaHora (fechaHora),
  INDEX idx_googleEventId (googleEventId),
  UNIQUE KEY unique_cita_paciente (usuarioId, pacienteId, fechaHora)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Crear tabla de pacientes
CREATE TABLE IF NOT EXISTS pacientes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  usuarioId VARCHAR(255) NOT NULL,
  identificador VARCHAR(50) NOT NULL,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY unique_paciente (usuarioId, identificador),
  INDEX idx_usuarioId (usuarioId)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Crear tabla de tarifas
CREATE TABLE IF NOT EXISTS tarifas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL,
  precio DECIMAL(10, 2) NOT NULL,
  duracion INT NOT NULL,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Crear tabla para guardar tokens de Google Calendar
CREATE TABLE IF NOT EXISTS google_tokens (
  usuarioId VARCHAR(255) PRIMARY KEY,
  accessToken LONGTEXT NOT NULL,
  refreshToken LONGTEXT,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Crear tabla de gastos
CREATE TABLE IF NOT EXISTS gastos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  usuarioId VARCHAR(255) NOT NULL,
  concepto VARCHAR(255) NOT NULL,
  monto DECIMAL(10, 2) NOT NULL,
  metodoPago VARCHAR(50) DEFAULT 'efectivo',
  fecha DATE NOT NULL,
  notas LONGTEXT,
  nif VARCHAR(20) DEFAULT NULL,
  iva DECIMAL(5, 2) DEFAULT 0,
  irpf DECIMAL(5, 2) DEFAULT 0,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_usuarioId (usuarioId),
  INDEX idx_fecha (fecha)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS usuarios (
  id VARCHAR(255) PRIMARY KEY,
  nombre VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  sede VARCHAR(255) DEFAULT NULL,
  passwordHash VARCHAR(255) NOT NULL,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Insertar tarifas iniciales
INSERT INTO tarifas (nombre, precio, duracion) VALUES
('Sesión Individual', 70, 60),
('Sesión en Pareja', 90, 60),
('Terapia Familiar', 90, 60);
