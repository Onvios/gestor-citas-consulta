SET NAMES utf8mb4;
SET CHARACTER SET utf8mb4;
ALTER DATABASE gestor_citas CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci; 
ALTER TABLE tarifas CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci; 
DELETE FROM tarifas; 
INSERT INTO tarifas (nombre, precio, duracion) VALUES ('Sesión Individual', 70, 60), ('Sesión en Pareja', 90, 60), ('Terapia Familiar', 90, 60); 
SELECT * FROM tarifas;
