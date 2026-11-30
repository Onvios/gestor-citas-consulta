-- Migración para agregar relación entre citas y pacientes
-- Este script agrega la columna pacienteId a la tabla de citas y ajusta las restricciones

ALTER TABLE citas 
DROP INDEX identificador;

ALTER TABLE citas 
ADD COLUMN pacienteId INT,
ADD CONSTRAINT fk_citas_pacientes FOREIGN KEY (pacienteId) REFERENCES pacientes(id) ON DELETE CASCADE;

-- Crear índice compuesto para asegurar que (usuarioId, identificador, pacienteId) sea única
ALTER TABLE citas 
ADD UNIQUE KEY unique_cita_paciente (usuarioId, pacienteId, fechaHora);

-- Crear índice para mejorar búsquedas
CREATE INDEX idx_pacienteId ON citas(pacienteId);
