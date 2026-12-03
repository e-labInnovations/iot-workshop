#!/usr/bin/env python3
"""One small, simple Node-RED flow per lab, saved next to its sketch.

Labs 8 to 13 are written by hand here: each flow contains only what that lab's sketch
sends or expects (no light, no RSSI, no history, no multi-output functions), so it can be
a student's first Node-RED flow. Lab 14's flow is the starter flow's AI tab.

    python3 build_flow.py && python3 build_lab_flows.py

Use EITHER the starter flow OR these per-lab flows in one Node-RED, not both: they serve the
same URLs and topics. Config nodes (dashboard, broker, WebSocket listener) keep the starter
flow's ids, so several labs share one dashboard and one broker.
"""
import copy
import json
import os

here = os.path.dirname(os.path.abspath(__file__))
root = os.path.dirname(here)
starter = json.load(open(os.path.join(here, "starter-flow.json"), encoding="utf-8"))
by_id = {n["id"]: n for n in starter}
cfg = lambda i: copy.deepcopy(by_id[i])
DASH = ["ws_ui_base", "ws_ui_theme", "ws_ui_page"]


class Flow:
    def __init__(self, num, label, info):
        self.p = f"lab{num}_"
        self.tab = self.p + "tab"
        self.nodes = [{"id": self.tab, "type": "tab", "label": label, "disabled": False, "info": info, "env": []}]

    def add(self, nid, typ, x, y, wires=None, **kw):
        n = {"id": self.p + nid, "type": typ, "z": self.tab, **kw, "x": x, "y": y}
        if wires is not None:
            n["wires"] = [[self.p + w for w in port] for port in wires]
        self.nodes.append(n)
        return n

    def comment(self, nid, text, x, y, info=""):
        return self.add(nid, "comment", x, y, name=text, info=info)

    def debug(self, nid, name, x, y):
        return self.add(nid, "debug", x, y, [], name=name, active=True, tosidebar=True, console=False, tostatus=False,
                        complete="payload", targetType="msg", statusVal="", statusType="auto")

    def change_to(self, nid, name, x, y, wires, to, tot="msg", p="payload", pt="msg"):
        return self.add(nid, "change", x, y, wires, name=name, rules=[{"t": "set", "p": p, "pt": pt, "to": to, "tot": tot}],
                        action="", property="", **{"from": ""}, to="", reg=False)

    def group(self, name, order):
        self.nodes.append({"id": self.p + "grp", "type": "ui-group", "name": name, "page": "ws_ui_page", "width": "6", "height": "1",
                           "order": order, "showTitle": True, "className": "", "visible": "true", "disabled": "false", "groupType": "default"})

    def gauge(self, nid, title, units, mn, mx, segs, order, x, y):
        return self.add(nid, "ui-gauge", x, y, [], name=title, group=self.p + "grp", order=order, width=3, height=3,
                        gtype="gauge-half", gstyle="needle", title=title, units=units, icon="", prefix="", suffix="",
                        segments=[{"from": str(a), "color": c} for a, c in segs], min=mn, max=mx, sizeThickness=16, sizeGap=4,
                        sizeKeyThickness=8, styleRounded=True, styleGlow=False, className="")

    def switch_widget(self, nid, x, y, wires, decouple, order=3):
        return self.add(nid, "ui-switch", x, y, wires, name="LED", label="LED", group=self.p + "grp", order=order, width=0, height=0,
                        passthru=False, decouple=decouple, topic="topic", topicType="msg", style="", className="",
                        layout="row-spread", clickableArea="switch", onvalue="ON", onvalueType="str", onicon="", oncolor="",
                        offvalue="OFF", offvalueType="str", officon="", offcolor="")

    def config(self, *ids):
        self.nodes += [cfg(i) for i in ids]


TEMP_SEGS = [(0, "#3b82f6"), (20, "#22c55e"), (32, "#f59e0b"), (40, "#ef4444")]
HUM_SEGS = [(0, "#f59e0b"), (30, "#22c55e"), (70, "#3b82f6")]


def gauges(f, src_x, y, wires_from):
    """Two change nodes (pick temperature / humidity out of the JSON) and two gauges."""
    f.change_to("pick_t", "temperature", src_x, y, [["g_t"]], "payload.temperature")
    f.change_to("pick_h", "humidity", src_x, y + 60, [["g_h"]], "payload.humidity")
    f.gauge("g_t", "Temperature", "°C", 0, 50, TEMP_SEGS, 1, src_x + 220, y)
    f.gauge("g_h", "Humidity", "%", 0, 100, HUM_SEGS, 2, src_x + 220, y + 60)


def lab08():
    f = Flow("08", "Lab 8: HTTP POST",
             "The ESP32 sends POST /api/sensors with {\"temperature\":..,\"humidity\":..} every 5 s. "
             "Node-RED shows both on gauges and answers OK.")
    f.comment("c1", "Lab 8) ESP32 POSTs {temperature, humidity} to /api/sensors", 250, 40,
              "The http in node receives the request. Because the ESP32 says Content-Type: application/json, "
              "msg.payload is already an object: {temperature: 28.4, humidity: 61}.")
    f.add("in", "http in", 140, 120, [["dbg", "pick_t", "pick_h", "ok"]], name="POST /api/sensors", url="/api/sensors",
          method="post", upload=False, skipBodyParsing=False, swaggerDoc="")
    f.debug("dbg", "what arrived", 400, 60)
    gauges(f, 400, 120, None)
    f.change_to("ok", "reply OK", 400, 240, [["resp"]], "OK", tot="str")
    f.add("resp", "http response", 600, 240, [], name="200 OK", statusCode="", headers={})
    f.group("Lab 8: readings over HTTP", 1)
    f.config(*DASH)
    return f


def lab09():
    f = Flow("09", "Lab 9: HTTP polling",
             "Flip the LED switch on the dashboard: Node-RED remembers ON or OFF. "
             "The ESP32 asks GET /api/led every 5 s and gets that word back.")
    f.comment("c1", "Lab 9) the switch stores ON/OFF, the ESP32 asks for it", 230, 40,
              "Node-RED can't call the ESP32 (it's behind your router), so it just remembers the wanted state "
              "until the ESP32 asks.")
    f.switch_widget("sw", 130, 100, [["save"]], decouple=False, order=1)
    f.change_to("save", "remember in flow.led", 340, 100, [[]], "payload", p="led", pt="flow")
    f.add("in", "http in", 130, 180, [["read"]], name="GET /api/led", url="/api/led", method="get", upload=False,
          skipBodyParsing=False, swaggerDoc="")
    f.add("read", "function", 340, 180, [["resp"]], name="answer ON or OFF",
          func="// What the switch last said, or OFF if nobody touched it yet\nmsg.payload = flow.get('led') || 'OFF';\nreturn msg;",
          outputs=1, timeout=0, noerr=0, initialize="", finalize="", libs=[])
    f.add("resp", "http response", 540, 180, [], name="reply", statusCode="", headers={})
    f.group("Lab 9: LED by polling", 2)
    f.config(*DASH)
    return f


def lab10():
    f = Flow("10", "Lab 10: WebSocket",
             "One WebSocket at /ws/esp32: the ESP32 sends readings up, the switch sends ON/OFF down, "
             "and the ESP32 echoes ON/OFF back so the switch shows the real state.")
    f.comment("c1", "Lab 10) one open line: readings up, LED commands down", 250, 40,
              "Two kinds of message arrive on the same WebSocket: JSON readings, and the ESP32's ON/OFF echo. "
              "The switch node sends each kind its own way.")
    f.add("in", "websocket in", 120, 120, [["dbg", "which"]], name="from ESP32", server="ws_wsl", client="")
    f.debug("dbg", "what arrived", 330, 60)
    f.add("which", "switch", 330, 140, [["sw"], ["json"]], name="ON/OFF or readings?", property="payload",
          propertyType="msg", rules=[{"t": "regex", "v": "^(ON|OFF)$", "vt": "str", "case": False}, {"t": "else"}],
          checkall="false", repair=False, outputs=2)
    f.add("json", "json", 510, 180, [["pick_t", "pick_h"]], name="text → object", property="payload", action="obj", pretty=False)
    gauges(f, 690, 180, None)
    f.switch_widget("sw", 690, 100, [["out"]], decouple=True, order=3)
    f.add("out", "websocket out", 900, 100, [], name="to ESP32", server="ws_wsl", client="")
    f.group("Lab 10: WebSocket", 3)
    f.config("ws_wsl", *DASH)
    return f


def mqtt_readings(f, y=120):
    f.add("in", "mqtt in", 130, y, [["dbg", "pick_t", "pick_h"]], name="sensors", topic="ws/g01/sensors", qos="1",
          datatype="json", broker="ws_broker", nl=False, rap=True, rh=0, inputs=0)
    f.debug("dbg", "what arrived", 360, y - 60)
    gauges(f, 360, y, None)


def lab11():
    f = Flow("11", "Lab 11: MQTT publish",
             "Subscribes to ws/g01/sensors on broker.emqx.io and shows temperature and humidity. Change g01 to your group.")
    f.comment("c1", "Lab 11) subscribe to ws/g01/sensors (change g01 to your group)", 260, 40,
              "The mqtt in node is set to parse JSON, so msg.payload is already {temperature, humidity}.")
    mqtt_readings(f)
    f.group("Lab 11: readings over MQTT", 4)
    f.config("ws_broker", *DASH)
    return f


def lab12(num="12", label="Lab 12: MQTT publish + subscribe", broker_tls=False):
    f = Flow(num, label,
             "Readings arrive on ws/g01/sensors. The switch publishes ON/OFF to ws/g01/led/set; the ESP32 reports the "
             "real state on ws/g01/led/state (retained), which moves the switch. Change g01 to your group." +
             (" The broker is your EMQX Serverless on 8883 with TLS: fill in its address, then the username and "
              "password on the Security tab." if broker_tls else ""))
    f.comment("c1", f"Lab {int(num)}) readings in, LED commands out, real LED state back", 260, 40,
              "The switch only moves when the ESP32 confirms on led/state (Decouple is on), so it always shows the real LED.")
    mqtt_readings(f)
    f.switch_widget("sw", 360, 260, [["set"]], decouple=True, order=3)
    f.add("state", "mqtt in", 130, 260, [["sw"]], name="led/state", topic="ws/g01/led/state", qos="1", datatype="utf8",
          broker="ws_broker", nl=False, rap=True, rh=0, inputs=0)
    f.add("set", "mqtt out", 580, 260, [], name="led/set", topic="ws/g01/led/set", qos="1", retain="false", respTopic="",
          contentType="", userProps="", correl="", expiry="", broker="ws_broker")
    f.group(f"Lab {int(num)}: MQTT control", 4 + (num == "13"))
    f.config("ws_broker", *DASH)
    if broker_tls:
        for n in f.nodes:
            if n["id"] == "ws_broker":
                n.update({"broker": "xxxxxxxx.ala.asia-southeast1.emqxsl.com", "port": "8883", "usetls": True, "tls": "ws_tls"})
        f.config("ws_tls")
    return f


def write(path, nodes):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(nodes, fh, indent=2, ensure_ascii=False)
        fh.write("\n")
    print("wrote", os.path.relpath(path, root), len(nodes), "nodes")


for folder, f in [("firmware/lab08_http_post", lab08()), ("firmware/lab09_http_led_poll", lab09()),
                  ("firmware/lab10_nodered_websocket", lab10()), ("firmware/lab11_mqtt_publish", lab11()),
                  ("firmware/lab12_mqtt_pubsub", lab12()),
                  ("firmware/lab13_mqtt_tls", lab12("13", "Lab 13: MQTT over TLS", broker_tls=True))]:
    write(os.path.join(root, folder, "nodered-flow.json"), f.nodes)

# Lab 14: the whole AI tab, next to its code in node-red/ai/
ai = [copy.deepcopy(n) for n in starter if n.get("z") == "ws_ai_tab" or n["id"] == "ws_ai_tab"]
for n in ai:
    if n["id"] == "ws_ai_tab":
        n["label"] = "Lab 14: AI chat"
need = set()
def deps(node):
    for v in node.values():
        if isinstance(v, str) and v in by_id and "z" not in by_id[v] and by_id[v]["type"] != "tab" and v not in need:
            need.add(v)
            deps(by_id[v])
for n in ai:
    deps(n)
ai += [cfg(c) for c in sorted(need)]
write(os.path.join(here, "ai", "nodered-flow.json"), ai)
