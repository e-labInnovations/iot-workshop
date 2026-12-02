#!/usr/bin/env python3
"""Cut starter-flow.json into one small, importable flow per lab.

Each lab's flow lands next to its sketch, e.g. firmware/lab09_http_led_poll/nodered-flow.json,
on its own tab ("Lab 9: HTTP polling"), with the config nodes it needs (dashboard, broker,
WebSocket listener). Run it after build_flow.py:

    python3 build_flow.py && python3 build_lab_flows.py

Use EITHER the starter flow OR the per-lab flows in one Node-RED, not both: they serve the
same URLs and topics. Config nodes keep the starter flow's ids, so importing several labs
reuses one dashboard and one broker (Node-RED asks whether to replace or skip them).
"""
import copy
import json
import os

here = os.path.dirname(os.path.abspath(__file__))
root = os.path.dirname(here)
flow = json.load(open(os.path.join(here, "starter-flow.json"), encoding="utf-8"))
by_id = {n["id"]: n for n in flow}

GAUGES = ["split readings", "Temperature", "Humidity", "Light", "history", "Wi-Fi RSSI (dBm)"]
LABS = [
    ("08", "firmware/lab08_http_post", "Lab 8: HTTP POST",
     "The ESP32 POSTs its readings to /api/sensors; the dashboard shows them.",
     ["Stage 1) HTTP: ESP32 POSTs JSON to /api/sensors", "POST /api/sensors", "check + remember", "HTTP body",
      "online until 30 s of silence", "reply", "Device", "LED"] + GAUGES),
    ("09", "firmware/lab09_http_led_poll", "Lab 9: HTTP polling",
     "The dashboard switch stores the wanted LED state; the ESP32 asks GET /api/led every 5 s.",
     ["The LED switch below feeds HTTP, WebSocket and MQTT", "GET /api/led", "wanted LED", "reply", "LED",
      "remember wanted LED"]),
    ("10", "firmware/lab10_nodered_websocket", "Lab 10: WebSocket",
     "One open WebSocket at /ws/esp32: readings come up, LED commands go down.",
     ["Lab 10) WebSocket: wss://<app>/ws/esp32", "WebSocket in", "readings or LED echo", "LED", "to ESP32",
      "websocket in"] + GAUGES),
    ("11", "firmware/lab11_mqtt_publish", "Lab 11: MQTT publish",
     "Subscribes to ws/g01/sensors on broker.emqx.io. Change g01 to your group.",
     ["Stage 2 + 3) MQTT sensors: ESP32 -> broker -> here", "sensors", "raw sensor JSON", "status", "Device"] + GAUGES),
    ("12", "firmware/lab12_mqtt_pubsub", "Lab 12: MQTT publish + subscribe",
     "Readings on ws/g01/sensors, LED commands on ws/g01/led/set, real state on ws/g01/led/state.",
     ["Stage 2 + 3) MQTT sensors: ESP32 -> broker -> here", "MQTT device status + control (two-way)", "sensors",
      "raw sensor JSON", "status", "Device", "led/state", "LED", "led/set"] + GAUGES),
    ("13", "firmware/lab13_mqtt_tls", "Lab 13: MQTT over TLS",
     "Lab 12's flow, with the broker switched to your EMQX Serverless (8883, TLS, login). "
     "Double-click any MQTT node, edit the broker: Server, then Security tab: username and password.",
     ["Stage 2 + 3) MQTT sensors: ESP32 -> broker -> here", "MQTT device status + control (two-way)", "sensors",
      "raw sensor JSON", "status", "Device", "led/state", "LED", "led/set"] + GAUGES),
]


def config_deps(node, acc):
    for v in node.values():
        if isinstance(v, str) and v in by_id and "z" not in by_id[v] and by_id[v]["type"] != "tab" and v not in acc:
            acc.add(v)
            config_deps(by_id[v], acc)


def compact_rows(nodes):
    """Close the vertical gaps left by the nodes of other labs."""
    ys = sorted({n["y"] for n in nodes})
    new, prev_old, prev_new = {}, None, 40
    for y in ys:
        prev_new = 40 if prev_old is None else prev_new + min(y - prev_old, 80)
        new[y], prev_old = prev_new, y
    for n in nodes:
        n["y"] = new[n["y"]]


def write(path, nodes):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(nodes, f, indent=2, ensure_ascii=False)
        f.write("\n")
    print("wrote", os.path.relpath(path, root), len(nodes), "nodes")


for num, folder, label, info, names in LABS:
    tab = f"lab{num}_tab"
    pick = [n for n in flow if n.get("z") == "ws_main_tab" and (n.get("name") in names or n["type"] in names)]
    ids = {n["id"]: f"lab{num}_{n['id']}" for n in pick}
    cfg = set()
    for n in pick:
        config_deps(n, cfg)
    out = [{"id": tab, "type": "tab", "label": label, "disabled": False, "info": info, "env": []}]
    body = []
    for n in pick:
        n = copy.deepcopy(n)
        n["id"], n["z"] = ids[n["id"]], tab
        if "wires" in n:
            n["wires"] = [[ids[w] for w in port if w in ids] for port in n["wires"]]
        body.append(n)
    compact_rows(body)
    out += body
    for c in sorted(cfg):
        c = copy.deepcopy(by_id[c])
        if num == "13" and c["type"] == "mqtt-broker":
            c.update({"broker": "xxxxxxxx.ala.asia-southeast1.emqxsl.com", "port": "8883", "usetls": True, "tls": "ws_tls"})
        out.append(c)
    if num == "13":
        out.append(copy.deepcopy(by_id["ws_tls"]))
    write(os.path.join(root, folder, "nodered-flow.json"), out)

# Lab 14: the whole AI tab, next to its code in node-red/ai/
ai = [copy.deepcopy(n) for n in flow if n.get("z") == "ws_ai_tab" or n["id"] == "ws_ai_tab"]
for n in ai:
    if n["id"] == "ws_ai_tab":
        n["label"] = "Lab 14: AI chat"
cfg = set()
for n in ai:
    config_deps(n, cfg)
ai += [copy.deepcopy(by_id[c]) for c in sorted(cfg)]
write(os.path.join(here, "ai", "nodered-flow.json"), ai)
