# Node-RED starter flow

`starter-flow.json` gives every group a working dashboard in a few minutes. It needs **@flowfuse/node-red-dashboard** (Dashboard 2.0) installed from the palette.

The flow follows the workshop's three stages. The dashboard is the same in all three; only the way data reaches Node-RED changes.

| Stage | ESP32 talks to | What you change in Node-RED |
|---|---|---|
| 1. HTTP | `https://<app>.onrender.com/api/sensors` | Nothing |
| 2. MQTT | `broker.emqx.io:1883`, no TLS, no login | Nothing (the flow's default broker) |
| 3. MQTT + TLS | Your own EMQX Serverless on `8883` | The **MQTT broker** config node only |

Every node explained, with flow views: [Node-RED flows](https://utils.elabins.com/iot-workshop/docs/code/nodered) and the *The Node-RED side* section of each lab page.

## One flow per lab

`build_lab_flows.py` writes one small, simple flow per lab (only what that sketch uses), saved next to each sketch (`firmware/lab08_http_post/nodered-flow.json` ... `lab13_mqtt_tls`, and `ai/nodered-flow.json` for Lab 14). Each opens on its own tab. Use either those or `starter-flow.json`, not both. Regenerate after changing the starter flow: `python3 build_flow.py && python3 build_lab_flows.py`.

## Import

1. ☰ → **Import** → select `starter-flow.json` → **Import**.
2. Replace `g01` with your group id in every MQTT node's topic (Ctrl+F helps).
3. **Deploy**, then open `/dashboard`.

### Stage 3: switch to your own broker

Double-click any MQTT node, then the pencil next to **MQTT broker**:

- **Server**: your deployment address (`xxxxxxxx.ala.asia-southeast1.emqxsl.com`), **Port** `8883`
- Tick **Use TLS**, TLS configuration *System CAs*
- **Security** tab: the username `nodered` and its password

Deploy. Every MQTT node reconnects through the new broker; nothing else changes.

## Lab 14: the AI tab

The **AI** tab adds an *Ask your device (AI)* chat card to the dashboard. It needs a free Groq key: double-click the **AI** tab, **Environment variables**, `GROQ_API_KEY` (type credential), Deploy. It subscribes to the same `sensors` and `led/state` topics and can publish `led/set`. The function code and chat widget are in [`ai/`](ai/) for reading; `build_flow.py` copies them into the flow.

## Camera demo: `camera-flow.json` (instructor)

For the ESP32-CAM demo station. Import it **after** `starter-flow.json` (it adds a card to the same dashboard page), set `GROQ_API_KEY` on its tab, Deploy. Flash `firmware/ai_cam_stream` to an AI Thinker ESP32-CAM.

- The camera sends JPEG frames to `wss://<app>/cam`; Node-RED keeps the newest one in memory (never in the database) and forwards up to 5 a second to the dashboard.
- **Find objects** downloads a TensorFlow.js model (COCO-SSD, ~5 MB, once) and runs it in the viewer's browser: boxes and labels on the live stream, about 20 ms per frame on a laptop. Needs internet to download the model.
- **Ask** sends the newest frame and a question to a vision model on Groq (`GROQ_VISION_MODEL`, default `qwen/qwen3.8-27b`). It answers in about a second, and is sometimes wrong: a good thing to show.

## What's in it

**Tab "IoT Workshop", top half: stage 1 (HTTP)**

| Endpoint | Does |
|---|---|
| `POST /api/sensors` | ESP32 sends JSON (`{"temperature":27.5,"humidity":61,"light":40,"led":false,"rssi":-60,"uptime":12}`). Feeds the dashboard. Reply: `{"ok":true,"led":"ON"}`, the LED state the dashboard wants. Non-JSON gets `400`. |
| `GET /api/led` | `ON` or `OFF` as plain text, for boards that poll instead of reading the POST reply |
| `GET /api/sensors` | Last reading plus a timestamp. Open it in a phone browser. |
| `GET /api/led` (fed back) | Each poll also moves the dashboard switch to the value the board just fetched, so students see the polling delay (Lab 9). |
| WebSocket `/ws/esp32` | Lab 10: the board sends sensor JSON and gets `ON`/`OFF` the moment the switch is flipped; it echoes `ON`/`OFF` back to move the switch. Use `wss://<app>.onrender.com/ws/esp32`. |

The **Device** text shows `online (HTTP)` while posts arrive and `offline` after 30 s of silence. These endpoints have no login: anyone with the URL can post fake readings. That is the lead-in to MQTT with a username and password.

**Tab "IoT Workshop", bottom half: stages 2 and 3 (MQTT)**

| Subscribes to | Shows |
|---|---|
| `ws/g01/sensors` (JSON) | Temperature + humidity gauges, light gauge, RSSI, 1-hour history chart, raw JSON in the debug sidebar |
| `ws/g01/status` | Device online/offline (Last Will) |
| `ws/g01/led/state` | LED switch (decoupled: shows the device's reported state) |
| `ws/g01/button` | Pop-up notification |

The LED switch publishes `ON`/`OFF` to `ws/g01/led/set` and also stores it for `GET /api/led`, so one switch works in every stage.

**Tab "Simulator (no hardware)"**: disabled by default. Enable it to fake an ESP32. Click **use HTTP** (the default) or **use MQTT**:

- HTTP: posts readings to this Node-RED's own `/api/sensors` every 5 s and takes the LED from the reply.
- MQTT: publishes sensors every 5 s, an `online` status, and answers `led/set` with `led/state`.

Disable it when the real board is online.

## Regenerating

`build_flow.py` generates the JSON (instructors only):

```bash
python3 build_flow.py                                          # starter-flow.json (stage 1 + 2 defaults)
python3 build_flow.py --group g05 --broker xxxx.emqxsl.com --port 8883 --tls --out g05.json
python3 build_flow.py --group g05 --broker 192.168.0.10 --out pi-g05.json   # Pi backup, plain 1883
```
