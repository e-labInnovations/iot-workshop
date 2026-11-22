# Lab guide (students)

Work through the labs in order. Each one ends with a **✅ Checkpoint**: show it to a volunteer to get your progress card ticked.

Your group id is `<group>` (e.g. `g05`). Topics always start with `ws/<group>/`.

Stuck for more than 5 minutes? Check [troubleshooting](troubleshooting.md), then raise your hand.

---

## Lab 1: Hello ESP32 (25 min)

1. Plug the ESP32 into your laptop with the USB cable.
2. Arduino IDE: **Tools → Board → esp32 → ESP32 Dev Module**, then **Tools → Port** (the new COM/tty port).
3. Open `firmware/lab1_hello_esp32/lab1_hello_esp32.ino` and click **Upload** (→).
   If it says *Connecting.....* for a long time, **hold the BOOT button** until the upload starts.
4. Open **Tools → Serial Monitor** and set **115200 baud**.

✅ **Checkpoint 1:** the blue LED blinks and the Serial Monitor shows the chip model and "LED ON / LED OFF".

---

## Lab 2: Sensors (35 min)

1. **Unplug USB**, then wire the DHT11, LDR + 10 kΩ and button as shown in [hardware](hardware.md#wiring).
2. Plug back in. Open `firmware/lab2_sensors` and upload.
3. Watch the Serial Monitor. Breathe on the DHT11, cover the LDR, press the button.

✅ **Checkpoint 2:** real temperature, humidity and light values are printed, and the button toggles the LED.

---

## Lab 3: Wi-Fi (15 min)

1. Open `firmware/lab3_wifi`. In the **EDIT ME** block set `WIFI_SSID` and `WIFI_PASS` to the workshop Wi-Fi (on the board/slide).
2. Upload and watch the scan list, then *Connected! IP: ...*.

✅ **Checkpoint 3:** your ESP32 prints its IP address and RSSI.

---

## Lab 4: Publish to EMQX (45 min)

1. **Watch first.** In the EMQX console **Online Test** (or MQTTX), connect as `nodered` and subscribe to `ws/<group>/#`.
2. Open `firmware/lab4_mqtt_publish` and fill in the **EDIT ME** block:

   ```cpp
   #define WIFI_SSID   "IoT-Workshop"
   #define WIFI_PASS   "........"
   #define MQTT_HOST   "abc12345.ala.asia-southeast1.emqxsl.com"   // EMQX Overview
   #define MQTT_PORT   8883
   #define MQTT_USER   "esp32"
   #define MQTT_PASS   "........"
   #define GROUP_ID    "g05"
   ```

3. Upload. The Serial Monitor should show `MQTT: ... connected` and then a `PUB` line every 5 s.
4. In the EMQX console you should see the JSON arrive on `ws/<group>/sensors`.

✅ **Checkpoint 4:** your sensor JSON appears in the EMQX console / MQTTX.

Think about it: what happens in the console when you unplug the ESP32? (Nothing yet... until Lab 6.)

---

## Lab 5: Node-RED dashboard (45 min)

1. Open your Node-RED editor (`https://<your-app>.onrender.com` → **Open the flow editor**) and log in.
2. If you haven't yet: **☰ → Manage palette → Install → @flowfuse/node-red-dashboard**.
3. **☰ → Import**, paste the contents of [`node-red/starter-flow.json`](../node-red/starter-flow.json) (or select the file), and click **Import**.
4. Configure the broker: double-click any purple MQTT node, then the ✏️ next to **Server = EMQX**:
   - **Connection** tab: Server = your EMQX address, Port = `8883`, **Use TLS** ticked (TLS config = *System CAs*)
   - **Security** tab: Username `nodered` and its password
   - Click **Update**, then **Done**.
5. Change the group id: every MQTT node's topic starts with `ws/g01/`. Change `g01` to your group id in all of them (the **Search** box, Ctrl+F, finds them).
6. Click **Deploy**. The MQTT nodes should show a green *connected* dot.
7. Open `https://<your-app>.onrender.com/dashboard` on your laptop **and on your phone**.

ESP32 not ready? Double-click the **Simulator (no hardware)** tab, set it to **Enabled**, and deploy. It publishes fake data on your topics. Disable it again when your real board is online.

✅ **Checkpoint 5:** live gauges and the history chart update on your phone.

---

## Lab 6: Two-way control (35 min)

1. Open `firmware/lab6_two_way_control`, copy your **EDIT ME** settings from Lab 4, and upload.
2. On the dashboard:
   - **Device** should say `online`.
   - Flip the **LED** switch. The LED on the board follows.
   - Press the **button** on the breadboard. A notification pops up and the LED toggles; the dashboard switch follows too.
3. Unplug the ESP32 and wait about 45 s. **Device** changes to `offline`. That's the broker publishing your device's **Last Will**.

Why does the switch wait for the ESP32? The switch is *decoupled*: it only shows what the device **reports** on `led/state`, not what you clicked. If the device is offline, the switch doesn't lie to you.

✅ **Checkpoint 6:** the dashboard switch controls the LED, the button shows a notification, and online/offline works.

---

## Challenge

Pick one (or invent your own) and demo it at the end:

| Idea | Hint |
|---|---|
| **Heat alert**: notification when temperature > 32 °C | `switch` node on `msg.payload` → `ui-notification` |
| **Night light**: LED on automatically when light < 30 % | `switch` → `change` (set payload `ON`) → MQTT out `led/set` |
| **Telegram bot** that sends you the temperature | install `node-red-contrib-telegrambot` |
| **Schedule**: LED on at 18:00, off at 23:00 | `inject` node with a time schedule |
| **Rate limit**: only one alert per 10 minutes | `delay` node in *rate limit* mode, or `trigger` |
| **Save history** in your Neon database | install `node-red-contrib-postgresql`, insert each reading |
| **Relay**: switch a real (low-voltage!) load | relay module on GPIO 2; check active-LOW |
| **Min/max today** shown on the dashboard | function node with `context.get/set`, `ui-text` |

✅ **Checkpoint 7:** your automation works in front of a volunteer.
