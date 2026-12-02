# IoT Workshop: ESP32 + MQTT (EMQX) + Node-RED

A two-day, hands-on IoT workshop for college students: day 1 is 12 short labs and day 2 three more from a blinking LED to AI, day 2 is a build-something day. Each group of four builds its **own free cloud IoT stack**:

```
ESP32 + sensors ──MQTT/TLS──▶ EMQX Serverless ◀──MQTT/TLS── Node-RED on Render ──▶ live dashboard
```

First the ESP32 on its own (blink, Wi-Fi scan, its own hotspot and web page, WebSocket, station mode: Labs 1 to 7), then the cloud in three stages, with the same dashboard throughout:

1. **HTTP and WebSocket**: the ESP32 talks to its own Node-RED on Render (Labs 8 to 10)
2. **MQTT**: the public `broker.emqx.io:1883`, no TLS, no login (Labs 11, 12)
3. **MQTT + TLS**: the group's own EMQX Serverless with certificate check and login (Lab 13)

**Site (slides + guides):** https://utils.elabins.com/iot-workshop/

## What's inside

| Path | What |
|---|---|
| [`slides/`](slides/index.html) | Interactive slide deck: code simulator, HTTP vs MQTT race, pub/sub sandbox, live MQTT-over-WebSocket client, project planner. Works offline (all assets bundled); arrow keys, F = fullscreen, ? = help |
| [`docs/workshop-plan.md`](docs/workshop-plan.md) | Instructor plan: goals, timeline, schedule, risks, fallbacks |
| [`docs/student-setup.md`](docs/student-setup.md) | Pre-workshop homework: accounts, Arduino IDE, Node-RED on Render, EMQX |
| [`docs/lab-guide.md`](docs/lab-guide.md) | Labs 1 to 15 + challenge, with checkpoints |
| [`docs/code/`](docs/code/) | Every sketch explained line by line: libraries, each line, what to try |
| [`docs/tinyml-guide.md`](docs/tinyml-guide.md) | Instructors: what Lab 15 (TinyML) does, how to rehearse and teach it |
| [`tinyml/`](tinyml/) | TinyML trainer (Lab 15): collect, train in the browser, generate an Arduino sketch |
| [`feedback/`](feedback/) | Feedback form (answers go to the instructors' Telegram) |
| [`docs/hardware.md`](docs/hardware.md) | Kit list, wiring, pin map |
| [`docs/troubleshooting.md`](docs/troubleshooting.md) | Upload, sensor, Wi-Fi, MQTT and Node-RED problems |
| [`docs/instructor-checklist.md`](docs/instructor-checklist.md) | Dry run, venue network test, progress cards |
| [`docs/backup-plan.md`](docs/backup-plan.md) | Raspberry Pi offline fallback (Mosquitto + Node-RED per group) |
| [`firmware/`](firmware/) | Arduino sketches for each lab |
| [`node-red/`](node-red/) | Starter flow (Dashboard 2.0): HTTP, WebSocket and MQTT endpoints, the AI chat tab (Lab 14), a hardware simulator; plus `camera-flow.json` for the ESP32-CAM demo |
| [`backup/`](backup/) | Docker Compose for the Pi backup |

## Stack (all free plans, no credit card)

- **ESP32** DevKit + DHT11, LDR, button, LED
- **[EMQX Serverless](https://www.emqx.com/en/cloud)**: MQTT broker (TLS on 8883)
- **[Node-RED on Render](https://elabins.com/blog/run-node-red-247-for-free-on-render-with-turso-or-neon)** ([ashad-red](https://github.com/e-labInnovations/ashad-red)), with flows stored in **Neon** or **Turso**
- **[@flowfuse/node-red-dashboard](https://dashboard.flowfuse.com/)** (Dashboard 2.0)

## Tested

- All sketches compile for `esp32:esp32:esp32` (Arduino ESP32 core 3.3.7, PubSubClient 2.8, DHT sensor library 1.4.7).
- On a real ESP32-D0WD, against Node-RED 5.0.9 on Render:
  - Labs 1 to 7: blink, scan, hotspot web page (Lab 4 with two WebSocket clients at once), station, station + hotspot.
  - Labs 8 to 10: `HTTP 200` posts, polling `/api/led` with a real dashboard click, `wss://` to Render with the switch reaching the LED instantly.
  - Labs 11 and 12 on `broker.emqx.io:1883`: `led/set` → `led/state` in about 0.4 s.
  - Lab 13 on a real **EMQX Serverless** deployment (8883, certificate checked, user `esp32`): `led/set` → `led/state` in about 0.1 s.
  - Lab 14: the AI chat switched the real LED (`led/set` → `led/state` 0.12 s later), about 1 s per answer.
  - Lab 15: the generated model's outputs on the ESP32 match the browser's to 4 decimals.
- `starter-flow.json` on Node-RED 5.0.10 + Dashboard 1.37.0: imports cleanly; the HTTP endpoints answer, and the simulator tab drives the full loop in both HTTP and MQTT mode.

## Publish the site

GitHub repo → **Settings → Pages → Deploy from a branch → `main` / root**. Jekyll renders the Markdown docs; the slides are plain HTML.

## License

[MIT](LICENSE)
