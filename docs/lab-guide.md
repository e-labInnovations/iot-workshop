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

## The three stages

Labs 4 to 7 send the same sensor JSON to the same dashboard. Only the way it travels changes:

| Lab | How | Address | Encrypted | Login |
|---|---|---|---|---|
| 4 | HTTP POST | `https://<your-app>.onrender.com/api/sensors` | yes (HTTPS), server not checked | no |
| 5, 6 | MQTT | `broker.emqx.io:1883` (public) | **no** | no |
| 7 | MQTT + TLS | your EMQX Serverless, port `8883` | yes, server checked | yes |

---

## Lab 4: HTTP to your Node-RED (45 min)

**Node-RED first**

1. Open your Node-RED editor (`https://<your-app>.onrender.com` → **Open the flow editor**) and log in.
2. If you haven't yet: **☰ → Manage palette → Install → @flowfuse/node-red-dashboard**.
3. **☰ → Import**, paste the contents of [`node-red/starter-flow.json`](../node-red/starter-flow.json) (or select the file), click **Import**, then **Deploy**.
4. Open `https://<your-app>.onrender.com/dashboard` on your laptop **and on your phone**. The gauges are empty for now.

**Then the ESP32**

5. Open `firmware/lab4_http_post` and fill in the **EDIT ME** block:

   ```cpp
   #define WIFI_SSID     "IoT-Workshop"
   #define WIFI_PASS     "........"
   #define NODE_RED_URL  "https://g05-red.onrender.com"   // your app, no trailing slash, no /red
   #define HTTPS_CHECK   0
   ```

6. Upload. Every 5 s the Serial Monitor shows a line like
   `POST {...} -> 200 in 2600 ms, reply {"ok":true,"led":"OFF"}`.
7. Open `https://<your-app>.onrender.com/api/sensors` in a browser: that's your last reading.
8. Flip the **LED** switch on the dashboard and count. The LED changes only on the **next** post, up to 5 s later.

ESP32 not ready? Double-click the **Simulator (no hardware)** tab, set it to **Enabled**, deploy, then click the **use HTTP** button. It posts fake readings to your own `/api/sensors`. Disable it again when your real board is online.

✅ **Checkpoint 4:** live gauges on your phone, and the switch reaches the LED within 5 s.

Think about it: why can't Node-RED just tell the ESP32 "LED on" right away? (Your ESP32 sits behind the Wi-Fi router. Nobody on the internet can open a connection to it, so it has to keep asking.) And who else could post to your `/api/sensors`?

---

## Lab 5: Switch to MQTT (25 min)

1. **Watch first.** On the projector, the live client subscribes to `ws/#` on the public broker.
2. Open `firmware/lab5_mqtt_publish`. Copy your Wi-Fi settings and set `GROUP_ID`. Leave the broker lines as they are:

   ```cpp
   #define GROUP_ID      "g05"
   #define MQTT_HOST     "broker.emqx.io"
   #define MQTT_PORT     1883
   #define MQTT_USER     ""          // no login
   #define USE_TLS       0
   ```

3. Upload. The Serial Monitor shows `MQTT: ... connected`, then a `PUB` line every 5 s.
4. In Node-RED, change the group id: every MQTT node's topic starts with `ws/g01/`. Change `g01` to your group id in all of them (the **Search** box, Ctrl+F, finds them). **Deploy.** The MQTT nodes show a green *connected* dot.
5. Your dashboard updates again, now through MQTT. Find your group on the projector too.

✅ **Checkpoint 5:** your readings reach the dashboard over MQTT, and the whole room can see them on the projector.

That last part is the problem: port 1883 is plain text, and a public broker lets anyone subscribe. We fix it in Lab 7.

---

## Lab 6: Two-way control (35 min)

1. Open `firmware/lab6_two_way_control`, copy your **EDIT ME** settings from Lab 5, and upload.
2. On the dashboard:
   - **Device** should say `online`.
   - Flip the **LED** switch. The LED on the board follows **instantly**. Compare that with Lab 4.
   - Press the **button** on the breadboard. A notification pops up and the LED toggles; the dashboard switch follows too.
3. Unplug the ESP32 and wait about 45 s. **Device** changes to `offline`. That's the broker publishing your device's **Last Will**.

Why does the switch wait for the ESP32? The switch is *decoupled*: it only shows what the device **reports** on `led/state`, not what you clicked. If the device is offline, the switch doesn't lie to you.

✅ **Checkpoint 6:** the dashboard switch controls the LED, the button shows a notification, and online/offline works.

---

## Lab 7: Secure it, TLS and a login (30 min)

You need your EMQX Serverless details from [setup](student-setup.md#step-2-emqx-serverless-mqtt-broker-one-per-group): the address and the `esp32` and `nodered` passwords.

1. **ESP32.** In `lab6_two_way_control`, replace the five broker lines with your own broker and upload:

   ```cpp
   #define MQTT_HOST     "abc12345.ala.asia-southeast1.emqxsl.com"   // EMQX Overview
   #define MQTT_PORT     8883
   #define MQTT_USER     "esp32"
   #define MQTT_PASS     "........"
   #define USE_TLS       1
   ```

   The board now checks the broker's certificate (`ca_cert.h`) and logs in.

2. **Node-RED.** Double-click any purple MQTT node, then the ✏️ next to **Server = MQTT broker**:
   - **Connection** tab: Server = your EMQX address, Port = `8883`, **Use TLS** ticked (TLS config = *System CAs*)
   - **Security** tab: Username `nodered` and its password
   - Click **Update**, **Done**, then **Deploy**. Every MQTT node reconnects through the new broker; nothing else changes.
3. Check the dashboard and the LED switch: everything works as before.
4. Look at the projector: your group's messages have stopped appearing on the public broker.

✅ **Checkpoint 7:** dashboard, LED and online/offline work through your own broker, and your group is gone from the public one.

Extra: set `HTTPS_CHECK 1` in `lab4_http_post` and upload it. Now the HTTP version also verifies the server (with `render_ca.h`). It still has no login, though.

---

## AI labs

AI can run in the cloud (a big model reached over HTTP), in the browser, or on the chip itself (TinyML). Lab 13 uses the cloud, Lab 14 the chip.

## Lab 13: Ask your device (30 min)

A chat box on your dashboard. Each question goes to an AI model (Groq) together with your latest reading and the LED state. The AI can answer in words, or call the tool `set_led`, which Node-RED turns into `led/set` for your ESP32.

1. Get a free API key at <https://console.groq.com/keys> (sign in with Google, **Create API key**, copy it).
2. In Node-RED open the **AI** tab (it is in `starter-flow.json`). Double-click the tab, **Environment variables**, set `GROQ_API_KEY` to your key (type: credential), **Done**, **Deploy**.
3. Your ESP32 runs Lab 11 or Lab 12, so readings arrive on `ws/<group>/sensors` and the LED listens on `led/set`.
4. Open `/dashboard`: the **Ask your device (AI)** card. Try *"How is the room?"*, *"It's dark, switch on the light"*, *"Switch everything off"*.

Look inside: **ask the AI** builds the request (a system prompt with your reading, the last few chat turns, and the `set_led` tool). **Groq** is a plain `http request` node, like the ESP32's POST in Lab 7. **read the answer** publishes `led/set` when the AI used the tool, then asks the AI for its final words.

| Problem | Fix |
|---|---|
| "I have no AI key yet" | `GROQ_API_KEY` is not set on the **AI** tab, or you didn't Deploy |
| "HTTP 401" | The key is wrong or was deleted |
| "HTTP 429" | Too many questions in a minute: wait a little |
| The AI says the device is offline | No reading in a while: check the ESP32 and the topic's group id |

✅ **Checkpoint 9:** you asked in plain English and the AI switched your LED.

## Lab 14: Teach your ESP32 gestures, TinyML (45 min)

The ESP32 learns to recognise what your hand does over the light sensor: *idle*, *covered*, *waving*, *torch*. You collect examples, the browser trains a small neural network, and the ESP32 then runs that network by itself, with no Wi-Fi.

1. Wire the light sensor as in Lab 2 (GPIO 34). Upload `firmware/lab14_tinyml_collect`. Close the Serial Monitor.
2. Open the **TinyML Trainer** in Chrome or Edge on a laptop: <https://utils.elabins.com/iot-workshop/tinyml/>. Press **Connect ESP32** and pick the board's port. The live chart should move when you cover the sensor.
3. For each gesture press **Record 3 s** and do it. Repeat 3 or 4 times per gesture, slightly differently each time, until every gesture has 30+ examples.
4. **Train the model.** Test accuracy should be above 90 %. If it isn't, record more varied examples.
5. Try the gestures again: the bars show the live guess.
6. Choose which gesture lights the LED, **Download sketch**, upload `lab14_tinyml_model.ino`, open the Serial Monitor at 115200.
7. Unplug the Wi-Fi router (or walk away from it). It keeps working: the model is on the chip.

How it works: every second of readings (20 values) becomes 4 numbers (average, spread, min, max). The network has 4 inputs, 8 hidden neurons and one output per gesture: 76 numbers in total, copied into the sketch as C arrays. The ESP32 multiplies and adds them 4 times a second.

| Problem | Fix |
|---|---|
| Connect is greyed out | The browser has no Web Serial: use Chrome or Edge on a laptop |
| "Failed to open serial port" | The Arduino Serial Monitor is still open: close it |
| The chart is flat | Light sensor not on GPIO 34, or `lab14_tinyml_collect` not uploaded |
| Two gestures get mixed up | Record more examples of both, more differently, and train again |

✅ **Checkpoint 10:** the Serial Monitor names your gesture and the LED lights when you wave, with no internet.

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
| **AI watchman**: the AI explains odd readings and sends them to Telegram | copy the AI tab's request; trigger it from a `switch` on the sensor value |
| **Your own TinyML model**: new gestures, or the button's press pattern | the TinyML Trainer accepts any gesture names |
| **Min/max today** shown on the dashboard | function node with `context.get/set`, `ui-text` |

✅ **Checkpoint 8:** your automation works in front of a volunteer.
