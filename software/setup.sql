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

INSERT INTO sensores (nombre, tipo, unidad, cuarto, topico_mqtt)
VALUES
    ('BMP 280 temperatura', 'temperatura', '°C', 'cocina', 'sensores/temperatura'),
    ('BMP 280 presion', 'presion', 'hPa', 'techo', 'sensores/presion'),
    ('VL53L0X', 'distancia', 'mm', 'entrada', 'sensores/distancia'),
    ('MQ-6', 'gas', 'ADC', 'cocina', 'sensores/mq-6'),
    ('MQ-135', 'gas', 'ADC', 'cocina', 'sensores/mq-135'),
    ('Fotorresistencia LDR', 'luz', 'ADC', 'techo', 'sensores/luz'),
    ('Lluvia', 'lluvia', '0/1', 'techo', 'sensores/lluvia')
ON DUPLICATE KEY UPDATE
    tipo = VALUES(tipo),
    unidad = VALUES(unidad),
    cuarto = VALUES(cuarto),
    topico_mqtt = VALUES(topico_mqtt);