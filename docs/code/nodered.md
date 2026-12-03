# Node-RED flows

[← All sketches](./) · [Starter flow on GitHub](https://github.com/e-labInnovations/iot-workshop/blob/main/node-red/starter-flow.json) · [Node-RED README](https://github.com/e-labInnovations/iot-workshop/blob/main/node-red/README.md)

From Lab 8 on, the ESP32 talks to **your own Node-RED** on Render. All of it comes from one file, `node-red/starter-flow.json`. This page shows what's inside; each lab's page has a **The Node-RED side** section that explains its own nodes one by one.

## Import it once

1. Node-RED: **☰ → Manage palette → Install** → `@flowfuse/node-red-dashboard` (Dashboard 2.0).
2. **☰ → Import** → select `starter-flow.json` → **Import**.
3. Replace `g01` with your group id in every MQTT node's topic (Ctrl+F helps).
4. **Deploy**, then open `https://<your-app>.onrender.com/dashboard`.

You get three tabs: **IoT Workshop** (the real thing), **Simulator (no hardware)** and **AI**.

## How to read a flow

| You see | It means |
|---|---|
| A box | A **node**: one small job (receive a request, run some code, show a gauge) |
| A grey line | A **wire**: a message travels along it, left to right |
| A dot on the left / right of a box | Input / output. Some nodes have several outputs: each line can go somewhere different |
| `msg` | The message object. `msg.payload` is the main content; other properties (`msg.topic`, `msg.req`...) ride along |
| "connected" under a node | The node is connected to the MQTT broker |
| A comment box (speech bubble) | Just a note for people, does nothing |
| Deploy | Nothing runs until you press it |

## Two ways to get the flows

| | What you get | Best for |
|---|---|---|
| **One small flow per lab** (`nodered-flow.json` next to each sketch) | Only what that lab's sketch uses, on its own tab. Lab 8 is just `http in` → 2 gauges + a reply | Learning: import each one as you reach the lab |
| **The starter flow** (`node-red/starter-flow.json`) | Everything at once: HTTP, WebSocket and MQTT endpoints feeding one dashboard, plus a hardware simulator and the AI chat | Instructors, demos, groups who want the full dashboard straight away |

Use one or the other in a Node-RED, not both: they listen on the same URLs and topics. The rest of this page describes the starter flow; each lab's own small flow is explained on its *Code explained* page.

## The IoT Workshop tab (starter flow)

![The IoT Workshop tab](img/nodered-main.png)

| Part | Nodes | Lab |
|---|---|---|
| HTTP: readings in | `POST /api/sensors` → `check + remember` | [Lab 8](lab08.md#the-node-red-side) |
| HTTP: LED state out | `GET /api/led` → `wanted LED` → `reply` | [Lab 9](lab09.md#the-node-red-side) |
| WebSocket | `/ws/esp32` in → `readings or LED echo`, and `to ESP32` out | [Lab 10](lab10.md#the-node-red-side) |
| MQTT readings | `sensors` → `split readings` → gauges, chart | [Lab 11](lab11.md#the-node-red-side) |
| MQTT control | `led/state` → `LED` switch → `led/set` | [Lab 12](lab12.md#the-node-red-side) |
| Secure broker | Same nodes, only the MQTT broker settings change | [Lab 13](lab13.md#the-node-red-side) |

The **LED switch** is shared: it feeds all three ways at once. HTTP (`remember wanted LED`, read by `GET /api/led`), WebSocket (`to ESP32`) and MQTT (`led/set`). So the same dashboard works whichever lab your ESP32 is running.

## The AI tab (Lab 14)

![The AI tab](img/nodered-lab14.png)

A chat card on the dashboard. Your question goes to an AI on Groq together with the latest readings; the AI can answer or switch the LED by publishing `led/set`. Explained in [Lab 14](lab14.md).

## The Simulator tab

![The Simulator tab](img/nodered-sim.png)

A fake ESP32 for when your board isn't ready. Press **use MQTT** or **use HTTP**: every 5 s it sends made-up readings exactly like the firmware does, and it answers LED commands. The dashboard can't tell the difference. Turn it off (**Disable** the tab, Deploy) once your real board is running, or both will fight over the gauges.

## One flow per lab

Each lab also has a small flow of its own, saved **next to the sketch** as `nodered-flow.json`. They are written separately from the starter flow and keep only what that lab's sketch sends or expects: no light, RSSI or history, no multi-output functions. Each opens on its own tab (*Lab 8: HTTP POST*, *Lab 9: HTTP polling*...).

| Lab | Flow file |
|---|---|
| 8 | [firmware/lab08_http_post/nodered-flow.json](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab08_http_post/nodered-flow.json) |
| 9 | [firmware/lab09_http_led_poll/nodered-flow.json](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab09_http_led_poll/nodered-flow.json) |
| 10 | [firmware/lab10_nodered_websocket/nodered-flow.json](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab10_nodered_websocket/nodered-flow.json) |
| 11 | [firmware/lab11_mqtt_publish/nodered-flow.json](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab11_mqtt_publish/nodered-flow.json) |
| 12 | [firmware/lab12_mqtt_pubsub/nodered-flow.json](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab12_mqtt_pubsub/nodered-flow.json) |
| 13 | [firmware/lab13_mqtt_tls/nodered-flow.json](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab13_mqtt_tls/nodered-flow.json) (broker already set to TLS on 8883: fill in your address and login) |
| 14 | [node-red/ai/nodered-flow.json](https://github.com/e-labInnovations/iot-workshop/blob/main/node-red/ai/nodered-flow.json) |

Importing a second lab reuses the same dashboard and broker settings: when Node-RED says some nodes already exist, choose to keep the existing ones. The files are generated by `node-red/build_lab_flows.py`.

## About the drawings

The flow pictures on these pages are drawn live in your browser from the flow JSON, as SVG, by [flowviewer.js](https://github.com/gorenje/node-red-flowviewer-js) by gorenje, the same renderer flows.nodered.org uses (its "don't do evil" licence is kept at the top of [`assets/js/flowviewer.js`](https://github.com/e-labInnovations/iot-workshop/blob/main/assets/js/flowviewer.js)). If the script can't load, you see a screenshot of the real editor instead. Some nodes can look a little different from the editor, but the nodes and wires are exactly the ones in the file.
