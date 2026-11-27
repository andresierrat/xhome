import paho.mqtt.client as mqtt
from paho.mqtt.enums import CallbackAPIVersion
import mysql.connector
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware
import os
from dotenv import load_dotenv

app = FastAPI(title="Casa IoT API", docs_url=None, redoc_url=None)

# Permite que React consulte la API desde el navegador.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Datos para conectarnos a MySQL.
load_dotenv()
DB_CONFIG = {
    "host": "localhost",
    "port": 3306,
    "user": "root",
    "password": os.environ["DB_PASSWORD"],
    "database": "xhome",
}

# Conecta la API al broker MQTT y mantiene la comunicación.
mqttc = mqtt.Client(CallbackAPIVersion.VERSION2)
mqttc.username_pw_set("arduino", os.environ["MQTT_PASSWORD"])
mqttc.connect("127.0.0.1", 1883, 60)
mqttc.loop_start()

# Abre una conexión con la base de datos.
def conectar():
    # ** pasa los elementos del diccionario como argumentos con nombre.
    # use_pure=True utiliza el conector implementado en Python.
    return mysql.connector.connect(**DB_CONFIG, use_pure=True)


# Ejecuta un SELECT y devuelve una lista de diccionarios.
# valores contiene los parámetros de la consulta, si los hay.
def consultar(sql, valores=()):
    cn = conectar()

    # Cada fila se devuelve como un diccionario: columna → valor.
    cur = cn.cursor(dictionary=True)

    try:
        cur.execute(sql, valores)
        return cur.fetchall()
    finally:
        # Cerramos los recursos incluso si falla la consulta.
        cur.close()
        cn.close()


# Responde a las peticiones GET en la ruta principal.
@app.get("/")
def inicio():
    return {"mensaje": "API de la casa IoT funcionando"}


# Devuelve todos los sensores, ordenados por identificador.
@app.get("/sensores")
def listar_sensores(cuarto: str | None = None):
    sql = (
        "SELECT id_sensor, nombre, tipo, unidad, cuarto, topico_mqtt "
        "FROM sensores"
    )

    if cuarto is None:
        return consultar(sql + " ORDER BY id_sensor")

    return consultar(sql + " WHERE cuarto = %s ORDER BY id_sensor", (cuarto,))


# Consulta un sensor usando el identificador de la URL.
@app.get("/sensores/{id_sensor}")
def obtener_sensor(id_sensor: int):
    # FastAPI valida que id_sensor sea un número entero.
    filas = consultar(
        "SELECT id_sensor, nombre, tipo, unidad, cuarto, topico_mqtt "
        "FROM sensores WHERE id_sensor = %s",
        (id_sensor,),
    )

    # Si no encontramos el sensor, respondemos con un error 404.
    if not filas:
        raise HTTPException(
            status_code=404,
            detail=f"No existe el sensor {id_sensor}",
        )

    # Devolvemos el único sensor encontrado.
    return filas[0]


# Consulta las últimas lecturas, con un filtro opcional por sensor.
@app.get("/lecturas")
def listar_lecturas(sensor: int | None = None, limite: int = 50):
    # Unimos cada lectura con el nombre y la unidad de su sensor.
    sql = (
        "SELECT l.id_lectura, l.id_sensor, s.nombre, s.unidad, "
        "l.valor, l.fecha_hora "
        "FROM lecturas l JOIN sensores s ON s.id_sensor = l.id_sensor "
    )
    valores = []

    # Si recibimos un sensor, consultamos únicamente sus lecturas.
    if sensor is not None:
        sql += "WHERE l.id_sensor = %s "
        valores.append(sensor)

    # Obtenemos las lecturas más recientes, hasta el límite indicado.
    sql += "ORDER BY l.fecha_hora DESC, l.id_lectura DESC LIMIT %s"
    valores.append(limite)

    filas = consultar(sql, tuple(valores))

    # Las ordenamos de la más antigua a la más reciente para graficarlas.
    filas.reverse()
    return filas

# Obtiene la lectura con el ID más alto de cada sensor.
@app.get("/lecturas/ultimas")
def ultimas_lecturas():
    return consultar(
        "SELECT s.id_sensor, s.nombre, s.tipo, s.unidad, "
        "s.cuarto, l.valor, l.fecha_hora, l.id_lectura "
        "FROM sensores s JOIN lecturas l ON l.id_sensor = s.id_sensor "
        "WHERE l.id_lectura = (SELECT MAX(id_lectura) FROM lecturas "
        "WHERE id_sensor = s.id_sensor) "
        "ORDER BY s.id_sensor"
    )


# Calcula mínimo, promedio, máximo y cantidad de lecturas por sensor.
@app.get("/resumen")
def resumen(tipo: str = "temperatura"):
    return consultar(
        "SELECT s.id_sensor, s.nombre, s.cuarto, s.unidad, "
        "MIN(l.valor) AS minimo, ROUND(AVG(l.valor), 2) AS promedio, "
        "MAX(l.valor) AS maximo, COUNT(*) AS total "
        "FROM sensores s JOIN lecturas l ON l.id_sensor = s.id_sensor "
        "WHERE s.tipo = %s "
        "GROUP BY s.id_sensor, s.nombre, s.cuarto, s.unidad "
        "ORDER BY s.id_sensor",
        (tipo,),
    )

# Consulta el ultimo estado registrado de cada actuador.
@app.get("/estados/ultimos")
def ultimos_estados():
    return consultar(
        "SELECT a.id_actuador, a.nombre, e.estado, e.fecha_hora "
        "FROM actuadores a JOIN estados e "
        "ON e.id_actuador = a.id_actuador "
        "WHERE e.id_estado = ("
        "SELECT MAX(id_estado) FROM estados "
        "WHERE id_actuador = a.id_actuador"
        ") "
        "ORDER BY a.id_actuador"
    )

# Define los campos que debe contener el JSON recibido.
class LecturaNueva(BaseModel):
    id_sensor: int
    valor: float

# Define el estado de los actuadores recibido desde la página.
class EstadoActuador(BaseModel):
    estado: int

# Define el limite de calor recibido desde el dashboard.
class ConfiguracionCalor(BaseModel):
    temperatura: float

# Guarda una lectura y devuelve 201 cuando se crea correctamente.
@app.post("/lecturas", status_code=201)
def crear_lectura(lectura: LecturaNueva):
    cn = conectar()
    cur = cn.cursor()

    try:
        cur.execute(
            "INSERT INTO lecturas (id_sensor, valor) VALUES (%s, %s)",
            (lectura.id_sensor, lectura.valor),
        )
        cn.commit()  # Confirma los cambios en la base de datos.

        return {
            "id_lectura": cur.lastrowid,
            "id_sensor": lectura.id_sensor,
            "valor": lectura.valor,
        }

    except mysql.connector.Error as err:
        cn.rollback()  # Deshace la operación si falla.

        # La llave foránea impide registrar un sensor inexistente.
        if err.errno == 1452:
            raise HTTPException(
                status_code=404,
                detail=f"No existe el sensor {lectura.id_sensor}",
            )
        raise

    finally:
        cur.close()
        cn.close()

# Recibe una orden para controlar las luces de un piso.
@app.post("/actuadores/led/{piso}")
def controlar_led(piso: str, orden: EstadoActuador):
    if piso not in ("arriba", "abajo"):
        raise HTTPException(
            status_code=400,
            detail="El piso debe ser arriba o abajo",
        )

    if orden.estado not in (0, 1):
        raise HTTPException(
            status_code=400,
            detail="El estado debe ser 0 o 1",
        )

    mqttc.publish(f"actuadores/led/{piso}", str(orden.estado))

    return {
        "mensaje": "Orden enviada",
        "piso": piso,
        "estado": orden.estado,
    }

# Recibe una orden para activar o desactivar la alarma.
@app.post("/actuadores/buzzer")
def controlar_buzzer(orden: EstadoActuador):
    if orden.estado not in (0, 1):
        raise HTTPException(
            status_code=400,
            detail="El estado debe ser 0 o 1",
        )

    mqttc.publish("actuadores/buzzer", str(orden.estado))

    return {"mensaje": "Orden enviada", "estado": orden.estado}

# Recibe la selección de vista para la pantalla OLED.
@app.post("/actuadores/oled")
def controlar_oled(orden: EstadoActuador):
    if orden.estado not in (1, 2, 3, 4, 5, 6, 7):
        raise HTTPException(
            status_code=400,
            detail="La vista debe ser un número del 1 al 7",
        )

    mqttc.publish("actuadores/oled", str(orden.estado))

    return {"mensaje": "Orden enviada", "estado": orden.estado}

# Envia una orden para abrir o cerrar la puerta.
@app.post("/actuadores/puerta")
def controlar_puerta(orden: EstadoActuador):
    if orden.estado not in (0, 1):
        raise HTTPException(
            status_code=400,
            detail="El estado debe ser 0 (cerrar) o 1 (abrir)",
        )

    mqttc.publish("actuadores/puerta", str(orden.estado))

    return {"mensaje": "Orden enviada", "estado": orden.estado}

# Envia al Arduino el limite de calor configurado desde el dashboard.
@app.post("/configuracion/temperatura_calor")
def configurar_calor(configuracion: ConfiguracionCalor):
    resultado = mqttc.publish(
        "configuracion/temperatura_calor",
        str(configuracion.temperatura),
    )

    if resultado.rc != mqtt.MQTT_ERR_SUCCESS:
        raise HTTPException(
            status_code=503,
            detail="No se pudo enviar la temperatura al broker MQTT",
        )

    return {
        "mensaje": "Configuración enviada",
        "temperatura": configuracion.temperatura,
    }

@app.delete("/lecturas/{id_lectura}")
def eliminar_lectura(id_lectura: int):
    cn = conectar()
    cur = cn.cursor()

    try:
        cur.execute(
            "DELETE FROM lecturas WHERE id_lectura = %s",
            (id_lectura,),
        )

        # Si no se borró ninguna fila, el ID no existe.
        if cur.rowcount == 0:
            raise HTTPException(
                status_code=404,
                detail=f"No existe la lectura {id_lectura}",
            )

        cn.commit()
        return {"mensaje": "Lectura eliminada", "id_lectura": id_lectura}
    finally:
        cur.close()
        cn.close()

# Maneja los errores de MySQL que no se resolvieron en los endpoints.
@app.exception_handler(mysql.connector.Error)
def error_mysql(request: Request, err: mysql.connector.Error):
    # Devuelve el error como JSON para poder verlo en Postman.
    return JSONResponse(
        status_code=500,
        content={"detail": f"Error de MySQL: {err.msg}"},
    )


# Correr con el entorno .venv activo:
# uvicorn api:app --reload