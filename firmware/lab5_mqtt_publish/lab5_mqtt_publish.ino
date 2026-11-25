/*
 * Lab 5: Publish sensor data over MQTT (Lab 7 adds TLS + login)
 *
 * Publishes JSON every 5 s to:  ws/<GROUP_ID>/sensors
 *   {"temperature":28.4,"humidity":61.0,"light":47,"rssi":-58,"uptime":123}
 *
 * Libraries: "PubSubClient" by Nick O'Leary, "DHT sensor library" by Adafruit
 * Check it in MQTTX or the slides' live client: subscribe to ws/<GROUP_ID>/#
 */

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include <DHT.h>
#include "ca_cert.h"

// ====== EDIT ME ======
#define WIFI_SSID     "IoT-Workshop"
#define WIFI_PASS     "change-me"
#define GROUP_ID      "g01"                   // your group number, lowercase, no spaces

// Lab 5 + 6: public broker, no TLS, no login. Anyone can read ws/<GROUP_ID>/#
#define MQTT_HOST     "broker.emqx.io"
#define MQTT_PORT     1883
#define MQTT_USER     ""                      // empty = no login
#define MQTT_PASS     ""
#define USE_TLS       0

// Lab 7: your own EMQX Serverless (TLS only). Replace the five lines above with:
//   #define MQTT_HOST  "xxxxxxxx.ala.asia-southeast1.emqxsl.com"  // EMQX Overview page
//   #define MQTT_PORT  8883
//   #define MQTT_USER  "esp32"                // EMQX > Access Control > Authentication
//   #define MQTT_PASS  "your-password"
//   #define USE_TLS    1
#define TLS_INSECURE  0                       // 1 = skip certificate check (debugging only!)
// =====================

#define DHT_PIN     4
#define DHT_TYPE    DHT11
#define LDR_PIN     34
#define PUBLISH_MS  5000

#if USE_TLS
WiFiClientSecure net;
#else
WiFiClient net;
#endif
PubSubClient mqtt(net);
DHT dht(DHT_PIN, DHT_TYPE);

String topicSensors = String("ws/") + GROUP_ID + "/sensors";
String clientId;
unsigned long lastPublish = 0;
unsigned long lastMqttTry = 0;

// JSON-safe number: NaN becomes null
// No username -> connect without login (NULL), instead of logging in as ""
const char* user() { return MQTT_USER[0] ? MQTT_USER : nullptr; }
const char* pass() { return MQTT_USER[0] ? MQTT_PASS : nullptr; }

String num(float v, int decimals) {
  return isnan(v) ? String("null") : String(v, decimals);
}

void connectWiFi() {
  Serial.printf("Wi-Fi: connecting to %s", WIFI_SSID);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.printf("\nWi-Fi: connected, IP %s\n", WiFi.localIP().toString().c_str());
}

bool connectMqtt() {
  Serial.printf("MQTT: connecting to %s:%d as %s ... ", MQTT_HOST, MQTT_PORT, clientId.c_str());
  if (mqtt.connect(clientId.c_str(), user(), pass())) {
    Serial.println("connected");
    return true;
  }
  // -2 = network/TLS problem, 4 = bad username/password, 5 = not authorised
  Serial.printf("failed, state=%d (see docs/troubleshooting.md)\n", mqtt.state());
  return false;
}

void setup() {
  Serial.begin(115200);
  delay(500);
  dht.begin();

  clientId = String("esp32-") + GROUP_ID + "-" + String((uint32_t)ESP.getEfuseMac(), HEX);

#if USE_TLS
#if TLS_INSECURE
  net.setInsecure();
#else
  net.setCACert(EMQX_CA_CERT);
#endif
#endif

  connectWiFi();
  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setBufferSize(512);
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) connectWiFi();

  if (!mqtt.connected()) {
    if (millis() - lastMqttTry > 5000) {  // retry every 5 s, don't block
      lastMqttTry = millis();
      connectMqtt();
    }
    return;
  }
  mqtt.loop();

  if (millis() - lastPublish >= PUBLISH_MS) {
    lastPublish = millis();
    float t = dht.readTemperature();
    float h = dht.readHumidity();
    int light = map(analogRead(LDR_PIN), 0, 4095, 0, 100);

    String json = String("{\"temperature\":") + num(t, 1) +
                  ",\"humidity\":" + num(h, 1) +
                  ",\"light\":" + light +
                  ",\"rssi\":" + WiFi.RSSI() +
                  ",\"uptime\":" + (millis() / 1000) + "}";

    bool ok = mqtt.publish(topicSensors.c_str(), json.c_str());
    Serial.printf("%s %s -> %s\n", ok ? "PUB" : "FAIL", topicSensors.c_str(), json.c_str());
  }
}
