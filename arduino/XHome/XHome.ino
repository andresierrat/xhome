// Bibliotecas para Wi-Fi, MQTT, sensores, OLED, fecha y hora, y credenciales locales.
#include <WiFiS3.h>
#include <PubSubClient.h>
#include <Wire.h>
#include <Adafruit_BMP280.h>
#include <Adafruit_VL53L0X.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <Servo.h>
#include <WiFiUdp.h>
#include <NTPClient.h>
#include "RTC.h"
#include "passwords.h"




// Etapas de inicio y funcionamiento del sistema.
enum Estado {
  INICIO,
  CONEXION_WIFI,
  SINCRONIZACION_RELOJ,
  CONEXION_MQTT,
  FUNCIONAMIENTO
};

// El sistema comienza en la etapa de inicio.
Estado estadoActual = INICIO;

// Guarda cuando comenzo el estado y si acabamos de entrar.
unsigned long tiempoAnterior = 0;
bool nuevoEstado = true;

// Cambia de estado y prepara su inicio, igual que en la practica.
void cambiarEstado(Estado siguiente) {
  estadoActual = siguiente;
  tiempoAnterior = millis();
  nuevoEstado = true;
}

// Clientes para la conexión Wi-Fi y MQTT.
WiFiClient wifiClient;
PubSubClient mqttClient(wifiClient);

// IPv4 de la computadora que ejecuta el broker en la red Wi-Fi actual.
IPAddress broker(172, 20, 10, 9);

// Configura NTP con un desfase de UTC-6 para sincronizar el RTC al iniciar.
WiFiUDP ntpUDP;
NTPClient relojNtp(ntpUDP, "time.google.com", -6 * 3600, 60000);

// Indica si el RTC ya tiene una fecha y hora sincronizadas.
bool relojSincronizado = false;

// Programa las lecturas de los sensores cada 5000 milisegundos.
unsigned long ultimaLectura = 0;
const unsigned long intervaloLectura = 5000;

// Sensor de temperatura y presión.
Adafruit_BMP280 bmp;
bool bmpDisponible = false;

// Sensor de distancia.
Adafruit_VL53L0X distancia;

// Pines de los sensores analogicos.
const int pinMq135 = A0;
const int pinLluvia = A1;
// Conexion confirmada: salida AO del modulo de lluvia al pin A1.
// Por debajo de 700 se considera lluvia: 1 = lluvia, 0 = seco.
const int umbralLluvia = 700;
const bool lluviaConfirmada = true;

// Pantalla OLED de 128 x 64 pixeles conectada al bus I2C.
const int anchoPantalla = 128;
const int altoPantalla = 64;
const int direccionOled = 0x3C;
Adafruit_SSD1306 pantalla(anchoPantalla, altoPantalla, &Wire, -1);

// Ultimas mediciones compartidas por la publicacion MQTT y las vistas de la OLED.
float temperatura = 0;
float presion = 0;
int gas = 0;
int lluvia = 0;
int distanciaMm = 0;
bool distanciaValida = false;

// Vista inicial: fecha, hora y bienvenida.
int vistaOled = 1;

// Indica si ya se tomaron las primeras lecturas.
bool lecturasDisponibles = false;

// Programa el refresco de la OLED cada 1000 milisegundos.
unsigned long ultimaPantalla = 0;
const unsigned long intervaloPantalla = 1000;

// Todos los LEDs de cada piso reciben la misma orden del dashboard.
const int pinLedArriba = 13;
const int pinLedAbajo = 12;
const int pinLedAbajo2 = 11;
const int pinLedAbajo3 = 10;

// Guarda las ordenes recibidas desde la pagina.
int ordenLedAbajo = 0;
int ordenLedArriba = 0;
int ordenBuzzer = 0;

// Servo para abrir y cerrar la puerta desde el dashboard.
Servo servoPuerta;

// Pin y angulos confirmados para la puerta de la maqueta.
const int pinServo = 9;
const int anguloCerrado = 90;
const int anguloAbierto = 30;

// Posicion ordenada de la puerta: 0 cerrada, 1 abierta.
int estadoPuerta = 0;

// Pin confirmado del buzzer.
const int pinBuzzer = 8;

// Umbrales ADC de demostracion: ajustar al probar el MQ-135.
const int limiteActivarGas = 530;
const int limiteDesactivarGas = 515;

// Guarda la alerta automatica detectada con el MQ-135.
bool alertaGas = false;

// Estado del sonido: 0 apagado, 1 activado.
int estadoBuzzer = 0;




// Muestra la bienvenida y pasa a la conexion Wi-Fi.
void estadoInicio() {
  if (nuevoEstado) {
    Serial.println("Estado: INICIO");

    pantalla.clearDisplay();
    pantalla.setTextSize(1);
    pantalla.setTextColor(SSD1306_WHITE);
    pantalla.setCursor(0, 0);
    pantalla.println("Bienvenido a XHome");
    pantalla.println("Iniciando...");
    pantalla.display();

    nuevoEstado = false;
  }

  cambiarEstado(CONEXION_WIFI);
}

// Inicia el Wi-Fi una vez al entrar y espera la conexion antes de pasar al reloj.
void estadoWifi() {
  if (nuevoEstado) {
    Serial.println("Estado: CONEXION_WIFI");

    pantalla.clearDisplay();
    pantalla.setTextSize(1);
    pantalla.setTextColor(SSD1306_WHITE);
    pantalla.setCursor(0, 0);
    pantalla.println("Conectando a Wi-Fi...");
    pantalla.display();

    if (WiFi.status() != WL_CONNECTED) {
      WiFi.begin(ssid, wifiPassword);
    }

    tiempoAnterior = millis();
    nuevoEstado = false;
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("WiFi conectado");
    Serial.print("IP del Arduino: ");
    Serial.println(WiFi.localIP());
    cambiarEstado(SINCRONIZACION_RELOJ);
  } else if (millis() - tiempoAnterior >= 10000) {
    // Reintenta cada diez segundos si todavia no hay conexion.
    Serial.println("Reintentando Wi-Fi...");
    WiFi.begin(ssid, wifiPassword);
    tiempoAnterior = millis();
  }
}

// Intenta sincronizar el reloj una vez y despues pasa a la conexion MQTT.
void estadoReloj() {
  if (nuevoEstado) {
    Serial.println("Estado: SINCRONIZACION_RELOJ");

    pantalla.clearDisplay();
    pantalla.setTextSize(1);
    pantalla.setTextColor(SSD1306_WHITE);
    pantalla.setCursor(0, 0);
    pantalla.println("Sincronizando reloj...");
    pantalla.display();

    // Abre la comunicacion NTP con Wi-Fi ya conectado.
    relojNtp.end();
    relojNtp.begin();

    bool sincronizado = false;
    if (WiFi.status() == WL_CONNECTED) {
      for (int intento = 1; intento <= 3; intento++) {
        Serial.print("Intento NTP ");
        Serial.print(intento);
        Serial.println(" de 3: time.google.com");

        if (relojNtp.forceUpdate()) {
          sincronizado = true;
          break;
        }
        Serial.println("Sin respuesta NTP.");
        if (intento < 3) delay(1000);
      }
    }

    if (sincronizado) {
      RTCTime horaInicial(relojNtp.getEpochTime());
      RTC.setTime(horaInicial);
      relojSincronizado = true;
      Serial.print("Fecha y hora sincronizadas: ");
      Serial.println(relojNtp.getFormattedTime());
    } else {
      Serial.println("No se pudo obtener la fecha y hora tras tres intentos.");
    }

    nuevoEstado = false;
  }

  cambiarEstado(CONEXION_MQTT);
}

// Conecta al broker, se suscribe y reporta los estados antes de funcionar.
void estadoMqtt() {
  // Si se pierde la red, vuelve al estado de conexion Wi-Fi.
  if (WiFi.status() != WL_CONNECTED) {
    mqttClient.disconnect();
    wifiClient.stop();
    cambiarEstado(CONEXION_WIFI);
    return;
  }

  if (mqttClient.connected()) {
    cambiarEstado(FUNCIONAMIENTO);
    return;
  }

  if (nuevoEstado) {
    Serial.println("Estado: CONEXION_MQTT");

    pantalla.clearDisplay();
    pantalla.setTextSize(1);
    pantalla.setTextColor(SSD1306_WHITE);
    pantalla.setCursor(0, 0);
    pantalla.println("Conectando a MQTT...");
    pantalla.display();

    nuevoEstado = false;
  } else if (millis() - tiempoAnterior < 5000) {
    return;
  }

  // Intenta al entrar y reintenta cada cinco segundos si falla.
  tiempoAnterior = millis();
  if (mqttClient.connect("XHomeArduino", mqttUser, mqttPassword)) {
    Serial.println("MQTT conectado");

    // Conserva las suscripciones a los controles del dashboard.
    mqttClient.subscribe("actuadores/oled");
    mqttClient.subscribe("actuadores/led/abajo");
    mqttClient.subscribe("actuadores/led/arriba");
    mqttClient.subscribe("actuadores/buzzer");
    mqttClient.subscribe("actuadores/puerta");

    // Reporta las luces solo cuando tienen un pin definido.
    if (pinLedArriba >= 0) {
      String mensajeLedArriba = String(ordenLedArriba);
      mqttClient.publish("estados/luces/arriba", mensajeLedArriba.c_str());
    }
    if (pinLedAbajo >= 0) {
      String mensajeLedAbajo = String(ordenLedAbajo);
      mqttClient.publish("estados/luces/abajo", mensajeLedAbajo.c_str());
    }

    // Conserva los reportes de puerta, buzzer y vista OLED.
    String mensajePuerta = String(estadoPuerta);
    mqttClient.publish("estados/puerta", mensajePuerta.c_str());
    String mensajeBuzzer = String(estadoBuzzer);
    mqttClient.publish("estados/buzzer", mensajeBuzzer.c_str());
    String mensajeOled = String(vistaOled);
    mqttClient.publish("estados/oled", mensajeOled.c_str());

    cambiarEstado(FUNCIONAMIENTO);
  } else {
    Serial.print("Error MQTT: ");
    Serial.println(mqttClient.state());
  }
}

// Inicializa entradas, salidas, sensores, OLED, reloj y configuracion MQTT.
void setup() {
  // Inicia el puerto serie para mostrar mensajes de diagnostico.
  Serial.begin(9600);

  // Configura como entradas los pines de MQ-135 y lluvia.
  pinMode(pinMq135, INPUT);
  if (lluviaConfirmada) pinMode(pinLluvia, INPUT);
  // Configura el buzzer y lo mantiene apagado al iniciar.
  pinMode(pinBuzzer, OUTPUT);
  noTone(pinBuzzer);

  // Mantiene apagadas las luces interiores cuando sus pines estan definidos.
  if (pinLedArriba >= 0) {
    pinMode(pinLedArriba, OUTPUT);
    digitalWrite(pinLedArriba, LOW);
  }
  if (pinLedAbajo >= 0) {
    pinMode(pinLedAbajo, OUTPUT);
    digitalWrite(pinLedAbajo, LOW);
    pinMode(pinLedAbajo2, OUTPUT);
    digitalWrite(pinLedAbajo2, LOW);
    pinMode(pinLedAbajo3, OUTPUT);
    digitalWrite(pinLedAbajo3, LOW);
  }

  // Configura el servo y ordena cerrar la puerta al iniciar.
  servoPuerta.attach(pinServo);
  servoPuerta.write(anguloCerrado);

  // Inicia el bus I2C compartido por BMP280, VL53L0X y OLED.
  Wire.begin();

  // Busca el BMP280 en la direccion 0x76.
  bmpDisponible = bmp.begin(0x76);

  if (!bmpDisponible) {
    // Prueba la direccion alternativa si no respondio en 0x76.
    bmpDisponible = bmp.begin(0x77);
  }

  if (!bmpDisponible) {
    // Permite probar lo demas sin publicar temperatura ni presion ficticias.
    Serial.println("BMP280 pendiente. Temperatura y presion no disponibles.");
  }

  // Inicia el sensor de distancia y comprueba que responda.
  if (!distancia.begin()) {
    Serial.println("No se encontro el VL53L0X.");

    while (true) {
      delay(1000);
    }
  }

  // Inicializa la OLED y detiene el programa si la biblioteca no puede iniciarla.
  if (!pantalla.begin(SSD1306_SWITCHCAPVCC, direccionOled)) {
    Serial.println("No se pudo iniciar la OLED.");

    while (true) {
      delay(1000);
    }
  }

  // Inicia el reloj interno; NTP se inicia despues de conectar Wi-Fi.
  RTC.begin();

  // Configura la dirección y el puerto del broker MQTT.
  mqttClient.setServer(broker, 1883);

  // Indica que funcion procesara los mensajes MQTT recibidos.
  mqttClient.setCallback(callback);

  // Prepara el comienzo de la maquina de estados.
  tiempoAnterior = millis();
}




// Selecciona la funcion de cada estado, como en la practica.
void loop() {
  switch (estadoActual) {
    case INICIO:
      estadoInicio();
      break;

    case CONEXION_WIFI:
      estadoWifi();
      break;

    case SINCRONIZACION_RELOJ:
      estadoReloj();
      break;

    case CONEXION_MQTT:
      estadoMqtt();
      break;

    case FUNCIONAMIENTO:
      estadoFuncionamiento();
      break;
  }
}

// Atiende sensores y actuadores mientras las conexiones estan disponibles.
void estadoFuncionamiento() {
  if (WiFi.status() != WL_CONNECTED) {
    mqttClient.disconnect();
    wifiClient.stop();
    cambiarEstado(CONEXION_WIFI);
    return;
  }

  if (!mqttClient.connected()) {
    cambiarEstado(CONEXION_MQTT);
    return;
  }

  if (nuevoEstado) {
    Serial.println("Estado: FUNCIONAMIENTO");
    actualizarPantalla();
    nuevoEstado = false;
  }

  // Atiende la comunicación MQTT.
  mqttClient.loop();

  // Toma lecturas cuando han pasado al menos cinco segundos desde la anterior.
  if (millis() - ultimaLectura >= intervaloLectura) {
    ultimaLectura = millis();

    // Actualiza temperatura y presion en las variables globales.
    if (bmpDisponible) {
      temperatura = bmp.readTemperature();
      presion = bmp.readPressure() / 100.0;
    }

    // Toma una medicion de distancia cada cinco segundos.
    VL53L0X_RangingMeasurementData_t medida;
    distancia.rangingTest(&medida, false);

    // Guarda la distancia si la medicion es valida.
    distanciaValida = (medida.RangeStatus == 0);

    if (distanciaValida) {
      distanciaMm = medida.RangeMilliMeter;
    }

    // Actualiza gas y lluvia en las variables globales.
    gas = analogRead(pinMq135);
    // Revisa la alarma con la nueva lectura del MQ-135.
    actualizarAlarma();
    if (lluviaConfirmada) {
      int lecturaLluvia = analogRead(pinLluvia);
      lluvia = (lecturaLluvia < umbralLluvia) ? 1 : 0;
    }

    // Indica que ya se tomaron las primeras lecturas.
    lecturasDisponibles = true;

    // Muestra gas y lluvia por Serial durante las pruebas.
    Serial.print("MQ-135: ");
    Serial.println(gas);

    if (lluviaConfirmada) {
      Serial.print("Lluvia: ");
      Serial.println(lluvia);
    }

    // Convierte gas y lluvia a texto numerico sin unidades.
    String mensajeGas = String(gas);
    String mensajeLluvia = String(lluvia);

    // Muestra temperatura y presion por Serial durante las pruebas.
    if (bmpDisponible) {
      Serial.print("Temperatura: ");
      Serial.print(temperatura);
      Serial.println(" C");
      Serial.print("Presion: ");
      Serial.print(presion);
      Serial.println(" hPa");
    }

    // Convierte temperatura y presion a texto numerico con dos decimales.
    String mensajeTemperatura = String(temperatura, 2);
    String mensajePresion = String(presion, 2);

    // Envia un numero por topico cuando hay conexion MQTT.
    if (mqttClient.connected()) {
      // Publica temperatura y presion en sus respectivos topicos.
      if (bmpDisponible) {
        mqttClient.publish("sensores/temperatura", mensajeTemperatura.c_str());
        mqttClient.publish("sensores/presion", mensajePresion.c_str());
      }

      // Publica gas y lluvia en sus respectivos topicos.
      mqttClient.publish("sensores/mq-135", mensajeGas.c_str());
      if (lluviaConfirmada) mqttClient.publish("sensores/lluvia", mensajeLluvia.c_str());

      // Repite el reporte de la OLED cada cinco segundos junto a las lecturas.
      String mensajeOled = String(vistaOled);
      mqttClient.publish("estados/oled", mensajeOled.c_str());
    }

    // Muestra y publica la distancia solo si la medicion es valida.
    if (distanciaValida) {
      Serial.print("Distancia: ");
      Serial.print(distanciaMm);
      Serial.println(" mm");

      // Convierte la distancia en milimetros a texto numerico.
      String mensajeDistancia = String(distanciaMm);

      // Publica la distancia valida cuando MQTT esta conectado.
      if (mqttClient.connected()) {
        mqttClient.publish(
          "sensores/distancia",
          mensajeDistancia.c_str()
        );
      }
    } else {
      // Informa por Serial del fallo y omite la publicacion de distancia.
      Serial.println("Medicion de distancia no valida.");
    }
  }

  // Refresca la OLED cuando transcurre un segundo desde su ultima actualizacion.
  if (millis() - ultimaPantalla >= intervaloPantalla) {
    ultimaPantalla = millis();
    actualizarPantalla();
  }

}




// Dibuja una de seis vistas: bienvenida y reloj, temperatura, presion, distancia, gas o lluvia.
void actualizarPantalla() {
  pantalla.clearDisplay();
  pantalla.setTextSize(1);
  pantalla.setTextColor(SSD1306_WHITE);
  pantalla.setCursor(0, 0);

  // Evita mostrar mediciones antes de la primera lectura.
  if (!lecturasDisponibles && vistaOled != 1) {
    pantalla.println("Esperando lecturas...");
    pantalla.display();
    return;
  }

  switch (vistaOled) {
    case 1: {
      // Muestra bienvenida, fecha y hora del reloj interno.
      pantalla.println("Bienvenido a XHome");
      pantalla.println();

      if (relojSincronizado) {
        RTCTime ahora;
        RTC.getTime(ahora);

        pantalla.print(ahora.getDayOfMonth());
        pantalla.print("/");
        pantalla.print((int)ahora.getMonth() + 1);
        pantalla.print("/");
        pantalla.println(ahora.getYear());

        if (ahora.getHour() < 10) pantalla.print("0");
        pantalla.print(ahora.getHour());
        pantalla.print(":");

        if (ahora.getMinutes() < 10) pantalla.print("0");
        pantalla.print(ahora.getMinutes());
        pantalla.print(":");

        if (ahora.getSeconds() < 10) pantalla.print("0");
        pantalla.println(ahora.getSeconds());
      } else {
        pantalla.println("Hora no sincronizada");
      }
      break;
    }

    case 2:
      // Temperatura en grados Celsius.
      pantalla.println("Temperatura");
      if (!bmpDisponible) {
        pantalla.println("BMP pendiente");
        break;
      }
      pantalla.print(temperatura, 2);
      pantalla.println(" C");
      break;

    case 3:
      // Presion atmosferica en hectopascales.
      pantalla.println("Presion");
      if (!bmpDisponible) {
        pantalla.println("BMP pendiente");
        break;
      }
      pantalla.print(presion, 2);
      pantalla.println(" hPa");
      break;

    case 4:
      // Distancia en milimetros, solo si es valida.
      pantalla.println("Distancia");

      if (distanciaValida) {
        pantalla.print(distanciaMm);
        pantalla.println(" mm");
      } else {
        pantalla.println("Medicion no valida");
      }
      break;

    case 5:
      // Valor analogico del MQ-135, sin convertir a ppm.
      pantalla.println("MQ-135");
      pantalla.print(gas);
      pantalla.println(" ADC");
      break;

    case 6:
      // Muestra el estado de lluvia calculado a partir de la lectura analogica.
      pantalla.println("Lluvia");
      if (!lluviaConfirmada) {
        pantalla.println("Conexion pendiente");
        break;
      }
      pantalla.println(lluvia == 1 ? "Esta lloviendo" : "Sin lluvia");
      break;
  }

  // Envia el contenido a la pantalla.
  pantalla.display();
}




// Procesa las ordenes MQTT de la OLED, luces y alarma.
void callback(char* topic, byte* payload, unsigned int length) {
  String mensaje = "";

  // Construye el texto usando solo los bytes recibidos.
  for (unsigned int i = 0; i < length; i++) {
    mensaje += (char)payload[i];
  }

  // Muestra la orden recibida durante las pruebas.
  Serial.print(topic);
  Serial.print(" : ");
  Serial.println(mensaje);
  // Selecciona una de las seis vistas de la OLED.
  if (String(topic) == "actuadores/oled") {
    if (length == 1 && mensaje[0] >= '1' && mensaje[0] <= '6') {
      vistaOled = mensaje.toInt();
      actualizarPantalla();

      // Reporta la vista seleccionada despues de actualizar la pantalla.
      String mensajeOled = String(vistaOled);
      mqttClient.publish("estados/oled", mensajeOled.c_str());
    }
  }

  // Acepta solo 0 o 1 para las luces y la alarma.
  else if (mensaje == "0" || mensaje == "1") {
    // Aplica y reporta la salida de cada piso por separado.
    if (String(topic) == "actuadores/led/abajo") {
      if (pinLedAbajo >= 0) {
        ordenLedAbajo = mensaje.toInt();
        digitalWrite(pinLedAbajo, ordenLedAbajo == 1 ? HIGH : LOW);
        digitalWrite(pinLedAbajo2, ordenLedAbajo == 1 ? HIGH : LOW);
        digitalWrite(pinLedAbajo3, ordenLedAbajo == 1 ? HIGH : LOW);
        String mensajeLedAbajo = String(ordenLedAbajo);
        mqttClient.publish("estados/luces/abajo", mensajeLedAbajo.c_str());
      } else {
        Serial.println("Pendiente definir el pin de luces de abajo.");
      }
    }
    else if (String(topic) == "actuadores/led/arriba") {
      if (pinLedArriba >= 0) {
        ordenLedArriba = mensaje.toInt();
        digitalWrite(pinLedArriba, ordenLedArriba == 1 ? HIGH : LOW);
        String mensajeLedArriba = String(ordenLedArriba);
        mqttClient.publish("estados/luces/arriba", mensajeLedArriba.c_str());
      } else {
        Serial.println("Pendiente definir el pin de luces de arriba.");
      }
    }
    // Aplica la orden manual sin esperar otra lectura del sensor.
    else if (String(topic) == "actuadores/buzzer") {
      ordenBuzzer = mensaje.toInt();
      actualizarAlarma();
    }
    // Aplica la orden y reporta la posicion ordenada del servo.
    else if (String(topic) == "actuadores/puerta") {
      estadoPuerta = mensaje.toInt();

      if (estadoPuerta == 1) {
        servoPuerta.write(anguloAbierto);
      } else {
        servoPuerta.write(anguloCerrado);
      }

      // Envia el estado para que Python lo guarde en MySQL.
      String mensajeEstado = String(estadoPuerta);
      mqttClient.publish("estados/puerta", mensajeEstado.c_str());
    }
  }
}

// Controla el sonido y reporta su estado por MQTT.
void actualizarAlarma() {
  // Actualiza la alerta usando los limites de demostracion.
  if (!alertaGas && gas >= limiteActivarGas) {
    alertaGas = true;
  } else if (alertaGas && gas <= limiteDesactivarGas) {
    alertaGas = false;
  }

  // Suena por activacion manual o por alerta de gas.
  if (ordenBuzzer == 1 || alertaGas) {
    tone(pinBuzzer, 1000);
    estadoBuzzer = 1;
  } else {
    noTone(pinBuzzer);
    estadoBuzzer = 0;
  }

  // Reporta el resultado para guardarlo en la base de datos.
  if (mqttClient.connected()) {
    String mensajeBuzzer = String(estadoBuzzer);
    mqttClient.publish("estados/buzzer", mensajeBuzzer.c_str());
  }
}
