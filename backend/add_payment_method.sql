-- Agregar columna de método de pago a citas (si no existe)
ALTER TABLE citas ADD COLUMN IF NOT EXISTS metodoPago VARCHAR(50) DEFAULT 'efectivo';

-- Crear tabla de gastos
CREATE TABLE IF NOT EXISTS gastos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  usuarioId VARCHAR(255) NOT NULL,
  concepto VARCHAR(255) NOT NULL,
  monto DECIMAL(10, 2) NOT NULL,
  metodoPago VARCHAR(50) NOT NULL DEFAULT 'efectivo',
  fecha DATE NOT NULL,
  notas LONGTEXT,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_usuarioId (usuarioId),
  INDEX idx_fecha (fecha)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
