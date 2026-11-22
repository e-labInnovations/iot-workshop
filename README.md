# IoT Workshop: ESP32 + MQTT (EMQX) + Node-RED

A one-day, hands-on IoT workshop for college students. Each group of four builds its **own free cloud IoT stack**:

```
ESP32 + sensors ──MQTT/TLS──▶ EMQX Serverless ◀──MQTT/TLS── Node-RED on Render ──▶ live dashboard
```

**Site (slides + guides):** https://e-labinnovations.github.io/iot-workshop/

## What's inside

| Path | What |
|---|---|
| [`slides/`](slides/index.html) | Interactive slide deck: code simulator, HTTP vs MQTT race, pub/sub sandbox, live MQTT-over-WebSocket client, project planner. Works offline (all assets bundled); arrow keys, F = fullscreen, ? = help |
| [`docs/workshop-plan.md`](docs/workshop-plan.md) | Instructor plan: goals, timeline, schedule, risks, fallbacks |
| [`docs/student-setup.md`](docs/student-setup.md) | Pre-workshop homework: accounts, Arduino IDE, Node-RED on Render, EMQX |
| [`docs/lab-guide.md`](docs/lab-guide.md) | Labs 1 to 6 + challenge, with checkpoints |
| [`docs/hardware.md`](docs/hardware.md) | Kit list, wiring, pin map |
| [`docs/troubleshooting.md`](docs/troubleshooting.md) | Upload, sensor, Wi-Fi, MQTT and Node-RED problems |
| [`docs/instructor-checklist.md`](docs/instructor-checklist.md) | Dry run, venue network test, progress cards |
| [`docs/backup-plan.md`](docs/backup-plan.md) | Raspberry Pi offline fallback (Mosquitto + Node-RED per group) |
| [`firmware/`](firmware/) | Arduino sketches for each lab |
| [`node-red/`](node-red/) | Starter flow (Dashboard 2.0) with a built-in hardware simulator |
| [`backup/`](backup/) | Docker Compose for the Pi backup |

## Stack (all free plans, no credit card)

- **ESP32** DevKit + DHT11, LDR, button, LED
- **[EMQX Serverless](https://www.emqx.com/en/cloud)**: MQTT broker (TLS on 8883)
- **[Node-RED on Render](https://elabins.com/blog/run-node-red-247-for-free-on-render-with-turso-or-neon)** ([ashad-red](https://github.com/e-labInnovations/ashad-red)), with flows stored in **Neon** or **Turso**
- **[@flowfuse/node-red-dashboard](https://dashboard.flowfuse.com/)** (Dashboard 2.0)

## Tested

- All sketches compile for `esp32:esp32:esp32` (Arduino ESP32 core 3.3.7, PubSubClient 2.8, DHT sensor library 1.4.7).
- `lab6_two_way_control` on a real ESP32-D0WD: TLS to an EMQX broker **with certificate verification**, sensor JSON received by Node-RED 5.0.9 on Render, and a dashboard `led/set` → LED → `led/state` round trip.
- `starter-flow.json` on Node-RED 5.0.10 + Dashboard 1.37.0: imports cleanly, and the simulator tab drives the full loop.

## Publish the site

GitHub repo → **Settings → Pages → Deploy from a branch → `main` / root**. Jekyll renders the Markdown docs; the slides are plain HTML.

## License

[MIT](LICENSE)
