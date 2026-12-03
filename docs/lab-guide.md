# Lab guide (students)

Work through the labs in order. Each one ends with a **✅ Checkpoint**: show it to a volunteer to get your progress card ticked. Every sketch is short: open it, change only the `#define` lines at the top, upload.

Your group id is `<group>` (e.g. `g05`). Hotspot names are `ESP32-<group>` and MQTT topics start with `ws/<group>/`.

New to HTTP, WebSocket or MQTT? Watch them work in [Protocols explained](protocols.md).

Want to know what each line does? Every sketch is explained line by line in [Code explained](code/).

Stuck for more than 5 minutes? Check [troubleshooting](troubleshooting.md), then raise your hand.

| Part | Labs | You learn |
|---|---|---|
| Device | 1 | Upload code, blink the LED |
| Wi-Fi | 2 to 7 | Scan, make a hotspot, serve a web page, live WebSocket, join a Wi-Fi |
| Cloud | 8 to 10 | Your own Node-RED dashboard on the internet, over HTTP and WebSocket |
| MQTT | 11, 12 | Publish and subscribe through a broker |
| Security | 13 | TLS, a certificate check and a login on your own broker |
| AI | 14, 15 | AI in the cloud, and a tiny model on the chip |

---

## Lab 1: Blink (20 min)

📖 [Code explained, line by line](code/lab01.md)

1. Plug the ESP32 into your laptop with the USB cable.
2. Arduino IDE: **Tools → Board → esp32 → ESP32 Dev Module**, then **Tools → Port** (the new COM/tty port).
3. Open `firmware/lab01_blink/lab01_blink.ino` and click **Upload** (→).
   If it says *Connecting.....* for a long time, **hold the BOOT button** until the upload starts.
4. Open **Tools → Serial Monitor** and set **115200 baud**.

✅ **Checkpoint 1:** the blue LED blinks and the Serial Monitor shows `LED ON` / `LED OFF`.

---

## Lab 2: Scan the air (10 min)

📖 [Code explained, line by line](code/lab02.md)

1. Open `firmware/lab02_wifi_scan` and upload. Nothing to edit.
2. Every 5 seconds the Serial Monitor lists the Wi-Fi networks around you and their signal strength in dBm: -30 is excellent, -90 is barely there.
3. Cover the board with your hand, or walk away from the router, and watch the numbers drop.

The ESP32 only sees **2.4 GHz** networks: a "5G" home network won't appear.

✅ **Checkpoint 2:** you can find the workshop network in the list, with its signal.

---

## Lab 3: Your ESP32's own web page (20 min)

📖 [Code explained, line by line](code/lab03.md)

The ESP32 makes its **own Wi-Fi hotspot** (access point) and serves a web page with ON and OFF buttons.

1. Open `firmware/lab03_ap_webserver` and change `g01` in `AP_SSID` to your group, e.g. `ESP32-g05`.
2. Upload. The Serial Monitor shows `Join Wi-Fi ESP32-g05 and open http://192.168.4.1`.
3. On your phone, join the Wi-Fi `ESP32-g05`, password `12345678`. If the phone warns "no internet", choose to stay connected.
4. Open **http://192.168.4.1** in the phone's browser and tap **ON** / **OFF**.

Each tap asks the ESP32 for `/on` or `/off`; it switches the LED and sends the page back. That's HTTP: the browser always asks first.

✅ **Checkpoint 3:** your phone switches the LED, with no router and no internet.

---

## Lab 4: Live control with a WebSocket (20 min)

📖 [Code explained, line by line](code/lab04.md)

1. **Tools → Manage Libraries**, install **WebSockets** by Markus Sattler.
2. Open `firmware/lab04_ap_websocket`, set your group in `AP_SSID`, upload.
3. Join the hotspot and open http://192.168.4.1 on **two phones** (or a phone and a laptop).
4. Tap **ON** on one. The other updates instantly, without reloading.

The page opens a WebSocket to the ESP32 (port 81) that stays open, so the ESP32 can **push** the new state to every open page (`broadcastTXT`). In Lab 3 the second phone never found out.

✅ **Checkpoint 4:** both screens show the LED state instantly.

---

## Lab 5: Live sensor graph (15 min)

📖 [Code explained, line by line](code/lab05.md)

Your first sensor. **Unplug USB**, then wire the **DHT11**: DATA → GPIO 4, + → 3V3, − → GND ([hardware](hardware.md#wiring)). Leave it wired: Labs 8 to 13 use it too.

1. Install the **DHT sensor library** by Adafruit (it asks to install *Adafruit Unified Sensor* too: say yes).
2. Open `firmware/lab05_dht_graph`, set your group in `AP_SSID`, upload.
3. Join the hotspot and open http://192.168.4.1. Temperature and humidity update every 2 s and a graph draws the last 2 minutes.
4. Breathe on the sensor: the blue humidity line jumps. Open the page on a second phone: its graph starts already filled.

Same WebSocket as Lab 4, but now the ESP32 sends JSON (`{"t":28.4,"h":61.0}`) and the phone draws the graph itself. No internet needed.

✅ **Checkpoint 5:** the graph moves when you breathe on the sensor.

---

## Lab 6: Join the workshop Wi-Fi (10 min)

📖 [Code explained, line by line](code/lab06.md)

1. Open `firmware/lab06_station`. Set `WIFI_SSID` and `WIFI_PASS` to the workshop Wi-Fi (on the board/slide).
2. Upload. Dots appear while it connects, then `Connected! IP address: 192.168.x.x`, then the signal every 2 s.

Now the ESP32 is a **station**: the router gave it an address, and it can reach the internet. Every lab from here on starts like this.

✅ **Checkpoint 6:** your ESP32 prints its IP address and signal.

---

## Lab 7: Both at once (15 min)

📖 [Code explained, line by line](code/lab07.md)

1. Open `firmware/lab07_station_ap`. Set the workshop Wi-Fi and your group in `AP_SSID`.
2. Upload. Two addresses are printed: *Workshop Wi-Fi: http://192.168.x.x* and *ESP32 hotspot: http://192.168.4.1*.
3. On a laptop connected to the workshop Wi-Fi, open the first address. On a phone connected to the ESP32's hotspot, open the second.

Same page, same LED, two ways in (`WiFi.mode(WIFI_AP_STA)`).

✅ **Checkpoint 7:** the LED page works from both addresses.

---

## The cloud labs

Labs 8 to 13 send readings to your own **Node-RED** on Render and control the LED from its dashboard. Only the way the data travels changes:

| Lab | How | Address | Encrypted | Login |
|---|---|---|---|---|
| 8, 9 | HTTP (POST readings, GET the LED state) | `https://<your-app>.onrender.com/api/...` | yes (HTTPS), server not checked | no |
| 10 | WebSocket | `wss://<your-app>.onrender.com/ws/esp32` | yes, server not checked | no |
| 11, 12 | MQTT | `broker.emqx.io:1883` (public) | **no** | no |
| 13 | MQTT + TLS | your EMQX Serverless, port `8883` | yes, server checked | yes |

**Node-RED flows: one small flow per lab.** Each lab from 8 to 13 has its own short flow, saved next to the sketch as `nodered-flow.json`. It contains only what that lab's sketch uses, opens on its own tab and adds its own card to the dashboard. Import it with **☰ → Import → select the file → Import → Deploy** (or use **Copy** / **Download** on the lab's *Code explained* page). Want everything at once instead (all labs, a hardware simulator, the AI chat)? Import [`node-red/starter-flow.json`](../node-red/starter-flow.json) once, **instead of** the per-lab flows, not as well.

From here on you need the **DHT11** you wired in Lab 5 (DATA → GPIO 4, + → 3V3, − → GND, [hardware](hardware.md#wiring)) and the **DHT sensor library** you installed then.

---

## Lab 8: Send your readings to Node-RED (40 min)

📖 [Code explained, line by line](code/lab08.md)

**Node-RED first**

1. Open your Node-RED editor (`https://<your-app>.onrender.com` → **Open the flow editor**) and log in.
2. If you haven't yet: **☰ → Manage palette → Install → @flowfuse/node-red-dashboard**.
3. **☰ → Import**, select [`firmware/lab08_http_post/nodered-flow.json`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab08_http_post/nodered-flow.json), click **Import**, then **Deploy**. A tab **Lab 8: HTTP POST** appears: `POST /api/sensors` → two gauges, and a reply.
4. Open `https://<your-app>.onrender.com/dashboard` on your laptop **and on your phone**. The gauges are empty for now. Tip: on the phone, Chrome ⋮ → **Install app** puts your dashboard on the home screen like a real app.

**Then the ESP32**

5. Open `firmware/lab08_http_post` and set:

   ```cpp
   #define WIFI_SSID     "IoT-Workshop"
   #define WIFI_PASS     "........"
   #define NODE_RED_URL  "https://g05-red.onrender.com"   // your app, no / at the end
   ```

6. Upload. Every 5 s the Serial Monitor shows `{"temperature":28.40,"humidity":61.00}  ->  HTTP 200`. The first one can take up to a minute while Render wakes up.
7. In Node-RED open the **debug** sidebar (🐞, top right): the **what arrived** node shows every reading as it comes in.

✅ **Checkpoint 8:** the gauges on your phone move with your real readings.

---

## Lab 9: Control the LED by asking (20 min)

📖 [Code explained, line by line](code/lab09.md)

1. Node-RED: import [`firmware/lab09_http_led_poll/nodered-flow.json`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab09_http_led_poll/nodered-flow.json) and **Deploy**. The dashboard gets a **Lab 9** card with an **LED** switch.
2. Open `firmware/lab09_http_led_poll`, same Wi-Fi and `NODE_RED_URL`, upload.
3. Every 5 s the Serial Monitor shows `HTTP 200  LED should be: OFF`.
4. Flip the **LED** switch on the dashboard and count the seconds until the LED follows.

Why can't Node-RED just tell the ESP32 right away? Your ESP32 sits behind the Wi-Fi router: nobody on the internet can open a connection to it. So it has to keep asking (**polling**). Faster polling means quicker reactions, but more data and battery wasted.

✅ **Checkpoint 9:** the LED follows the dashboard switch, up to 5 seconds late.

---

## Lab 10: One open line to Node-RED (25 min)

📖 [Code explained, line by line](code/lab10.md)

1. Node-RED: import [`firmware/lab10_nodered_websocket/nodered-flow.json`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab10_nodered_websocket/nodered-flow.json) and **Deploy** (a **Lab 10** card: two gauges and an LED switch).
2. Open `firmware/lab10_nodered_websocket`. Set the Wi-Fi and:

   ```cpp
   #define NODE_RED_HOST  "g05-red.onrender.com"   // the name only: no https://, no /
   ```

3. Upload. The Serial Monitor shows `WebSocket connected`, then `Sent {...}` every 5 s.
4. Flip the dashboard **LED** switch: the board follows instantly, and the switch moves when the board echoes the state back.

The ESP32 opened the connection (so the router lets it through), and it stays open: now Node-RED can talk first. This is Lab 4's idea, through the internet.

✅ **Checkpoint 10:** readings still reach the gauges, and the switch reaches the LED instantly.

---

## Lab 11: Publish over MQTT (25 min)

📖 [Code explained, line by line](code/lab11.md)

1. **Watch first.** On the projector, the live client subscribes to `ws/#` on the public broker.
2. **Tools → Manage Libraries**, install **PubSubClient** by Nick O'Leary.
3. Open `firmware/lab11_mqtt_publish`. Set the Wi-Fi and your group in `TOPIC`, e.g. `ws/g05/sensors`.
4. Upload. The Serial Monitor shows `MQTT connecting... connected`, then `Published {...}` every 5 s.
5. Node-RED: import [`firmware/lab11_mqtt_publish/nodered-flow.json`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab11_mqtt_publish/nodered-flow.json). Double-click the **sensors** node and change `g01` in its topic to your group. **Deploy.** The node shows a green *connected* dot.
6. Your dashboard updates, now through MQTT. Find your group on the projector too.

✅ **Checkpoint 11:** your readings reach the dashboard over MQTT, and the whole room can see them on the projector.

That last part is the problem: port 1883 is plain text, and a public broker lets anyone subscribe. Lab 13 fixes it.

---

## Lab 12: Control it from anywhere (25 min)

📖 [Code explained, line by line](code/lab12.md)

1. Node-RED: import [`firmware/lab12_mqtt_pubsub/nodered-flow.json`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab12_mqtt_pubsub/nodered-flow.json). Change `g01` to your group in its three MQTT nodes (`sensors`, `led/state`, `led/set`), **Deploy**.
2. Open `firmware/lab12_mqtt_pubsub`. Set the Wi-Fi and your group in the three topics.
3. Upload, then flip the dashboard **LED** switch. The board follows **instantly**. Compare with Lab 9.
4. The board reports back on `led/state`, and only then does the switch move. Unplug the board and flip the switch: it can't change, so it never lies about the real LED.

The ESP32 **subscribes** to `led/set`. The broker pushes every message on that topic to it the moment the dashboard publishes it.

✅ **Checkpoint 12:** the switch reaches the LED instantly, and always shows the board's real state.

---

## Lab 13: Secure it, TLS and a login (30 min)

📖 [Code explained, line by line](code/lab13.md)

You need your EMQX Serverless details from [setup](student-setup.md#step-2-emqx-serverless-mqtt-broker-one-per-group): the address and the `esp32` and `nodered` passwords.

1. **ESP32.** Open `firmware/lab13_mqtt_tls`. It's Lab 12 with the changes marked `NEW`. Set:

   ```cpp
   #define MQTT_HOST    "abc12345.ala.asia-southeast1.emqxsl.com"   // EMQX Overview
   #define MQTT_USER    "esp32"
   #define MQTT_PASS    "........"
   ```

   and the Wi-Fi and topics as in Lab 12. Upload. The board now checks the broker's certificate (`ca_cert.h`) and logs in.

2. **Node-RED.** Import [`firmware/lab13_mqtt_tls/nodered-flow.json`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab13_mqtt_tls/nodered-flow.json) (Lab 12's flow with the broker already set to port 8883 and TLS) and change `g01` as before. Then double-click any purple MQTT node, then the ✏️ next to **Server = MQTT broker**:
   - **Connection** tab: Server = your EMQX address, Port = `8883`, **Use TLS** ticked (TLS config = *System CAs*)
   - **Security** tab: Username `nodered` and its password
   - Click **Update**, **Done**, then **Deploy**. Every MQTT node reconnects through the new broker; nothing else changes.
3. Check the dashboard and the LED switch: everything works as before.
4. Look at the projector: your group's messages have stopped appearing on the public broker.

If the Serial Monitor shows `failed, state -2`: network or TLS problem (check the address). `state 4`: wrong password. `state 5`: user not allowed.

✅ **Checkpoint 13:** dashboard and LED work through your own broker, and your group is gone from the public one.

---

## AI labs

AI can run in the cloud (a big model reached over HTTP), in the browser, or on the chip itself (TinyML). Lab 14 uses the cloud, Lab 15 the chip.

## Lab 14: Ask your device (30 min)

📖 [Code explained, line by line](code/lab14.md)

A chat box on your dashboard. Each question goes to an AI model (Groq) together with your latest reading and the LED state. The AI can answer in words, or call the tool `set_led`, which Node-RED turns into `led/set` for your ESP32.

1. Get a free API key at <https://console.groq.com/keys> (sign in with Google, **Create API key**, copy it).
2. In Node-RED open the **AI** tab (it is in `starter-flow.json`). Double-click the tab, **Environment variables**, set `GROQ_API_KEY` to your key (type: credential), **Done**, **Deploy**.
3. Your ESP32 runs Lab 12 or Lab 13, so readings arrive on `ws/<group>/sensors` and the LED listens on `led/set`.
4. Open `/dashboard`: the **Ask your device (AI)** card. Try *"How is the room?"*, *"It's dark, switch on the light"*, *"Switch everything off"*.

Look inside: **ask the AI** builds the request (a system prompt with your reading, the last few chat turns, and the `set_led` tool). **Groq** is a plain `http request` node, like the ESP32's POST in Lab 8. **read the answer** publishes `led/set` when the AI used the tool, then asks the AI for its final words.

| Problem | Fix |
|---|---|
| "I have no AI key yet" | `GROQ_API_KEY` is not set on the **AI** tab, or you didn't Deploy |
| "HTTP 401" | The key is wrong or was deleted |
| "HTTP 429" | Too many questions in a minute: wait a little |
| The AI says the device is offline | No reading in a while: check the ESP32 and the topic's group id |

✅ **Checkpoint 14:** you asked in plain English and the AI switched your LED.

## Lab 15: Teach your ESP32 gestures, TinyML (45 min)

📖 [Code explained, line by line](code/lab15.md)

The ESP32 learns to recognise what your hand does over the light sensor: *idle*, *covered*, *waving*, *torch*. You collect examples, the browser trains a small neural network, and the ESP32 then runs that network by itself, with no Wi-Fi.

1. Wire the light sensor: LDR from 3V3 to GPIO 34, 10 kΩ from GPIO 34 to GND ([hardware](hardware.md#wiring)). Upload `firmware/lab15_tinyml_collect`. Close the Serial Monitor.
2. Open the **TinyML Trainer** in Chrome or Edge on a laptop: <https://utils.elabins.com/iot-workshop/tinyml/>. Press **Connect ESP32** and pick the board's port. The live chart should move when you cover the sensor.
3. For each gesture press **Record 3 s** and do it. Repeat 3 or 4 times per gesture, slightly differently each time, until every gesture has 30+ examples.
4. **Train the model.** Test accuracy should be above 90 %. If it isn't, record more varied examples.
5. Try the gestures again: the bars show the live guess.
6. Choose which gesture lights the LED, **Download sketch**, upload `lab15_tinyml_model.ino`, open the Serial Monitor at 115200.
7. Unplug the Wi-Fi router (or walk away from it). It keeps working: the model is on the chip.

How it works: every second of readings (20 values) becomes 4 numbers (average, spread, min, max). The network has 4 inputs, 8 hidden neurons and one output per gesture: 76 numbers in total, copied into the sketch as C arrays. The ESP32 multiplies and adds them 4 times a second.

| Problem | Fix |
|---|---|
| Connect is greyed out | The browser has no Web Serial: use Chrome or Edge on a laptop |
| "Failed to open serial port" | The Arduino Serial Monitor is still open: close it |
| The chart is flat | Light sensor not on GPIO 34, or `lab15_tinyml_collect` not uploaded |
| Two gestures get mixed up | Record more examples of both, more differently, and train again |

✅ **Checkpoint 15:** the Serial Monitor names your gesture and the LED lights when you wave, with no internet.

---

## Extras

Finished early, or looking for a day 2 idea? Try the [Extras](code/extras/): 12 small ESP32 + Node-RED projects (button notifications, a dimmer slider, a cloud night light, too-hot alerts, a scheduler, outside weather, Morse, poking another group's LED, and three Telegram bots: alerts on your phone, LED control from a chat, and asking your room for its temperature). Each has its sketch, its flow and a line-by-line page.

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

✅ **Checkpoint 15:** your automation works in front of a volunteer.
