// Extra 8: Morse messenger
//
// Type a message on the dashboard: the ESP32 blinks it in Morse code on its LED.
//   subscribes  ws/<group>/morse        the text to blink (letters, digits, spaces)
//   publishes   ws/<group>/morse/done   the same text, when it has finished blinking
//
// Needs: nothing to wire (on-board LED on GPIO 2)
// Node-RED: import nodered-flow.json from this folder
// Library: "PubSubClient" by Nick O'Leary

#include <WiFi.h>
#include <PubSubClient.h>

#define WIFI_SSID    "IoT-Workshop"
#define WIFI_PASS    "change-me"
#define TOPIC_MORSE  "ws/g01/morse"        // change g01 to your group
#define TOPIC_DONE   "ws/g01/morse/done"
#define LED_PIN      2
#define DOT          200                   // ms; a dash is 3 dots long

// Morse code for A to Z and 0 to 9: "." is a short blink, "-" a long one
const char* LETTERS[26] = {
  ".-", "-...", "-.-.", "-..", ".", "..-.", "--.", "....", "..", ".---", "-.-", ".-..", "--",
  "-.", "---", ".--.", "--.-", ".-.", "...", "-", "..-", "...-", ".--", "-..-", "-.--", "--.."
};
const char* DIGITS[10] = {
  "-----", ".----", "..---", "...--", "....-", ".....", "-....", "--...", "---..", "----."
};

WiFiClient net;
PubSubClient mqtt(net);
String message = "";                       // the next text to blink ("" = nothing to do)

// Called when a message arrives on a subscribed topic
void onMessage(char* topic, byte* payload, unsigned int length) {
  message = "";
  for (int i = 0; i < length && i < 30; i++) message += (char)payload[i];
  Serial.println("Received " + message);
}

// Wait, but keep MQTT alive (a long message takes many seconds to blink)
void pause(int ms) {
  unsigned long start = millis();
  while (millis() - start < ms) {
    mqtt.loop();
    delay(1);
  }
}

// Blink one letter, e.g. ".-" for A
void blinkCode(const char* code) {
  for (int i = 0; code[i] != '\0'; i++) {
    digitalWrite(LED_PIN, HIGH);
    if (code[i] == '.') pause(DOT);
    else pause(DOT * 3);
    digitalWrite(LED_PIN, LOW);
    pause(DOT);                            // gap between blinks of one letter
  }
  pause(DOT * 2);                          // gap between letters: 3 dots in total
}

void sendMorse(String text) {
  text.toUpperCase();
  for (int i = 0; i < text.length(); i++) {
    char c = text[i];
    Serial.print(c);
    if (c >= 'A' && c <= 'Z') blinkCode(LETTERS[c - 'A']);
    if (c >= '0' && c <= '9') blinkCode(DIGITS[c - '0']);
    if (c == ' ') pause(DOT * 4);          // gap between words: 7 dots in total
  }
  Serial.println();
}

void connectMqtt() {
  while (!mqtt.connected()) {
    Serial.print("MQTT connecting... ");
    String clientId = "esp32-" + String(random(100000));
    if (mqtt.connect(clientId.c_str())) {
      Serial.println("connected");
      mqtt.subscribe(TOPIC_MORSE);
    } else {
      Serial.print("failed, state ");
      Serial.println(mqtt.state());
      delay(2000);
    }
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);

  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println(" Wi-Fi connected");

  mqtt.setServer("broker.emqx.io", 1883);
  mqtt.setCallback(onMessage);
}

void loop() {
  connectMqtt();
  mqtt.loop();

  if (message != "") {
    String text = message;                 // take it, so a new message can arrive while we blink
    message = "";
    sendMorse(text);
    mqtt.publish(TOPIC_DONE, text.c_str());
  }
}
