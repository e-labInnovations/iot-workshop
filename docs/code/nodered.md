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

## The IoT Workshop tab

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

## Flow JSON per lab

Each lab's nodes on their own, for reading or for importing into an **empty** Node-RED (they're all already in the starter flow):

[Lab 8](flows/lab08.json) · [Lab 9](flows/lab09.json) · [Lab 10](flows/lab10.json) · [Lab 11](flows/lab11.json) · [Lab 12](flows/lab12.json) · [Lab 14](flows/lab14.json)
