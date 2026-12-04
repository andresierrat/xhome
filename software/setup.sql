SET NAMES utf8mb4;

CREATE DATABASE IF NOT EXISTS xhome;

USE xhome;

CREATE TABLE IF NOT EXISTS sensores (
    id_sensor INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL UNIQUE,
    tipo VARCHAR(30),
    unidad VARCHAR(10) NOT NULL,
    cuarto VARCHAR(50),
    topico_mqtt VARCHAR(100) UNIQUE
);

CREATE TABLE IF NOT EXISTS lecturas (
    id_lectura INT AUTO_INCREMENT PRIMARY KEY,
    id_sensor INT NOT NULL,
    valor DECIMAL(7, 2) NOT NULL,
    fecha_hora DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (id_sensor) REFERENCES sensores (id_sensor)
);

-- Conserva los IDs usados por el receptor y el dashboard.
INSERT INTO sensores (id_sensor, nombre, tipo, unidad, cuarto, topico_mqtt)
VALUES
    (1, 'BMP 280 temperatura', 'temperatura', '°C', 'cocina', 'sensores/temperatura'),
    (2, 'BMP 280 presion', 'presion', 'hPa', 'techo', 'sensores/presion'),
    (3, 'VL53L0X', 'distancia', 'mm', 'entrada', 'sensores/distancia'),
    (4, 'MQ-135', 'gas', 'ADC', 'cocina', 'sensores/mq-135'),
    (6, 'HW-028', 'lluvia', '0/1', 'techo', 'sensores/lluvia')
ON DUPLICATE KEY UPDATE
    tipo = VALUES(tipo),
    unidad = VALUES(unidad),
    cuarto = VALUES(cuarto),
    topico_mqtt = VALUES(topico_mqtt);

CREATE TABLE IF NOT EXISTS actuadores (
    id_actuador INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL UNIQUE,
    topico_mqtt VARCHAR(100) UNIQUE
);

CREATE TABLE IF NOT EXISTS estados (
    id_estado INT AUTO_INCREMENT PRIMARY KEY,
    id_actuador INT NOT NULL,
    estado int NOT NULL,
    fecha_hora DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (id_actuador) REFERENCES actuadores (id_actuador)
);

-- Conserva los IDs usados por el receptor y el dashboard.
INSERT INTO actuadores (id_actuador, nombre, topico_mqtt)
VALUES
    (1, 'Leds planta alta', 'estados/luces/arriba'),
    (2, 'Leds planta baja', 'estados/luces/abajo'),
    (4, 'Buzzer', 'estados/buzzer'),
    (5, 'Servomotor', 'estados/puerta'),
    (6, 'Pantalla OLED', 'estados/oled')
ON DUPLICATE KEY UPDATE
    topico_mqtt = VALUES(topico_mqtt);