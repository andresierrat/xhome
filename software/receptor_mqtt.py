import paho.mqtt.client as mqtt
from paho.mqtt.enums import CallbackAPIVersion
import mysql.connector
from mysql.connector import errorcode
import os
from dotenv import load_dotenv

load_dotenv()
DB_CONFIG = {
    "host": "localhost",
    "port": 3306,
    "user": "root",
    "password": os.environ["DB_PASSWORD"],
    "database": "xhome",
    "use_pure": True,
}

    
cn=  mysql.connector.connect(**DB_CONFIG)

def on_connect(client, userdata, flags, reason_code, properties):
    print(f"Connected with result code {reason_code}")
    client.subscribe("sensores/temperatura")
    client.subscribe("sensores/presion")
    client.subscribe("sensores/distancia")
    client.subscribe("sensores/mq-6")
    client.subscribe("sensores/mq-135")
    client.subscribe("sensores/luz")
    client.subscribe("sensores/lluvia")

def insert_temperatura(valor):
    sql= """
        INSERT INTO lecturas (id_sensor, valor) VALUES (%s,%s)
    """
    cur = cn.cursor()
    cur.execute(sql, (1,valor))
    cn.commit()
    nuevo_id = cur.lastrowid
    print(f"Se inserto un valor con id: {nuevo_id}")
    cur.close()

def insert_presion(valor):
    sql= """
        INSERT INTO lecturas (id_sensor, valor) VALUES (%s,%s)
    """
    cur = cn.cursor()
    cur.execute(sql, (2,valor))
    cn.commit()
    nuevo_id = cur.lastrowid
    print(f"Se inserto un valor con id: {nuevo_id}")
    cur.close()

def insert_distancia(valor):
    sql= """
        INSERT INTO lecturas (id_sensor, valor) VALUES (%s,%s)
    """
    cur = cn.cursor()
    cur.execute(sql, (3,valor))
    cn.commit()
    nuevo_id = cur.lastrowid
    print(f"Se inserto un valor con id: {nuevo_id}")
    cur.close()

def insert_mq6(valor):
    sql= """
        INSERT INTO lecturas (id_sensor, valor) VALUES (%s,%s)
    """
    cur = cn.cursor()
    cur.execute(sql, (4,valor))
    cn.commit()
    nuevo_id = cur.lastrowid
    print(f"Se inserto un valor con id: {nuevo_id}")
    cur.close()

def insert_mq135(valor):
    sql= """
        INSERT INTO lecturas (id_sensor, valor) VALUES (%s,%s)
    """
    cur = cn.cursor()
    cur.execute(sql, (5,valor))
    cn.commit()
    nuevo_id = cur.lastrowid
    print(f"Se inserto un valor con id: {nuevo_id}")
    cur.close()

def insert_luz(valor):
    sql= """
        INSERT INTO lecturas (id_sensor, valor) VALUES (%s,%s)
    """
    cur = cn.cursor()
    cur.execute(sql, (6,valor))
    cn.commit()
    nuevo_id = cur.lastrowid
    print(f"Se inserto un valor con id: {nuevo_id}")
    cur.close()

def insert_lluvia(valor):
    sql= """
        INSERT INTO lecturas (id_sensor, valor) VALUES (%s,%s)
    """
    cur = cn.cursor()
    cur.execute(sql, (7,valor))
    cn.commit()
    nuevo_id = cur.lastrowid
    print(f"Se inserto un valor con id: {nuevo_id}")
    cur.close()


def on_message(client, userdata, msg):
    if(msg.topic=="sensores/temperatura"):
        insert_temperatura(msg.payload)
    elif(msg.topic=="sensores/presion"):
        insert_presion(msg.payload)
    elif(msg.topic=="sensores/distancia"):
        insert_distancia(msg.payload)
    elif(msg.topic=="sensores/mq-6"):
        insert_mq6(msg.payload)
    elif(msg.topic=="sensores/mq-135"):
        insert_mq135(msg.payload)
    elif(msg.topic=="sensores/luz"):
        insert_luz(msg.payload)
    elif(msg.topic=="sensores/lluvia"):
        insert_lluvia(msg.payload)

    print(msg.topic + " " + msg.payload.decode())


mqttc = mqtt.Client(CallbackAPIVersion.VERSION2)
mqttc.on_connect = on_connect
mqttc.on_message = on_message
mqttc.username_pw_set("arduino", os.environ["MQTT_PASSWORD"])
mqttc.connect("192.168.1.68", 1883, 60)
mqttc.loop_forever()