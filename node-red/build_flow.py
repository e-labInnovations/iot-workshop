#!/usr/bin/env python3
"""Generates starter-flow.json (single source of truth for the workshop flow).

    python3 build_flow.py            -> writes starter-flow.json
    python3 build_flow.py --group g05 --broker x.emqxsl.com --port 8883 --tls --out g05.json

The flow follows the workshop's three stages:
    1. HTTP          ESP32 POSTs JSON to /api/sensors, polls /api/led
    2. MQTT          broker.emqx.io:1883, no TLS, no login (default)
    3. MQTT + TLS    the group's own EMQX Serverless on 8883 with username/password
Stage 3 only changes the broker config node; every MQTT node stays the same.

Students never need to run this; they import starter-flow.json.
"""
import argparse
import json

p = argparse.ArgumentParser()
p.add_argument("--group", default="g01")
p.add_argument("--broker", default="broker.emqx.io")
p.add_argument("--port", default="1883")
p.add_argument("--tls", action="store_true", help="stage 3: TLS (port 8883)")
p.add_argument("--sim", action="store_true", help="enable the simulator tab")
p.add_argument("--out", default="starter-flow.json")
a = p.parse_args()

G = a.group
T = lambda leaf: f"ws/{G}/{leaf}"
TAB, SIM = "ws_main_tab", "ws_sim_tab"
BROKER, TLS = "ws_broker", "ws_tls"
UI_BASE, UI_THEME, UI_PAGE = "ws_ui_base", "ws_ui_theme", "ws_ui_page"
G_LIVE, G_CTRL, G_HIST = "ws_grp_live", "ws_grp_ctrl", "ws_grp_hist"

nodes = []
add = nodes.append

# ---------------------------------------------------------------- tabs
add({"id": TAB, "type": "tab", "label": "IoT Workshop", "disabled": False,
     "info": "ESP32 -> Node-RED dashboard, in three stages.\n\n"
             "**Stage 1, HTTP** (top half). Nothing to set up. The ESP32 POSTs JSON to "
             "`/api/sensors` and polls `/api/led`. Open `/api/sensors` in a browser to see "
             "the last reading.\n\n"
             "**Stage 2, MQTT** (bottom half). The broker config points at the public "
             "`broker.emqx.io:1883`: no TLS, no login, anyone can read your topics.\n\n"
             "**Stage 3, MQTT + TLS**. Double-click the **MQTT broker** config and change only it: "
             "Server = your EMQX Serverless address, Port `8883`, tick **Use TLS** "
             "(TLS config *System CAs*), and on the Security tab the username and password.\n\n"
             f"Every MQTT node uses the group prefix `ws/{G}/`. Change `{G}` to your group id "
             "(Ctrl+F helps). Deploy, then open /dashboard."})
add({"id": SIM, "type": "tab", "label": "Simulator (no hardware)", "disabled": not a.sim,
     "info": "Pretends to be an ESP32. Enable this tab (double-click the tab > Enabled) "
             "if your board is not ready yet. Disable it again once the real ESP32 is online."})

# ---------------------------------------------------------------- config nodes
add({"id": TLS, "type": "tls-config", "name": "System CAs", "cert": "", "key": "", "ca": "",
     "certname": "", "keyname": "", "caname": "", "servername": "", "verifyservercert": True,
     "alpnprotocol": ""})
add({"id": BROKER, "type": "mqtt-broker", "name": "MQTT broker", "broker": a.broker, "port": a.port,
     "tls": TLS if a.tls else "", "clientid": "", "autoConnect": True,
     "usetls": a.tls, "protocolVersion": "4", "keepalive": "60", "cleansession": True,
     "autoUnsubscribe": True, "birthTopic": "", "birthQos": "0", "birthRetain": "false",
     "birthPayload": "", "birthMsg": {}, "closeTopic": "", "closeQos": "0",
     "closeRetain": "false", "closePayload": "", "closeMsg": {}, "willTopic": "",
     "willQos": "0", "willRetain": "false", "willPayload": "", "willMsg": {},
     "userProps": "", "sessionExpiry": ""})
add({"id": UI_BASE, "type": "ui-base", "name": "IoT Workshop", "path": "/dashboard",
     "appIcon": "", "includeClientData": True,
     "acceptsClientConfig": ["ui-notification", "ui-control"], "showPathInSidebar": False,
     "headerContent": "page", "navigationStyle": "default", "titleBarStyle": "default",
     "allowInstall": True})   # lets phones "Install app" (the dashboard becomes a PWA)
add({"id": UI_THEME, "type": "ui-theme", "name": "Workshop",
     "colors": {"surface": "#0f766e", "primary": "#0f766e", "bgPage": "#f1f5f9",
                "groupBg": "#ffffff", "groupOutline": "#e2e8f0"},
     "sizes": {"density": "default", "pagePadding": "12px", "groupGap": "12px",
               "groupBorderRadius": "8px", "widgetGap": "12px"}})
add({"id": UI_PAGE, "type": "ui-page", "name": "My IoT Device", "ui": UI_BASE, "path": "/home",
     "icon": "chip", "layout": "grid", "theme": UI_THEME,
     "breakpoints": [{"name": "Default", "px": "0", "cols": "3"},
                     {"name": "Tablet", "px": "576", "cols": "6"},
                     {"name": "Small Desktop", "px": "768", "cols": "9"},
                     {"name": "Desktop", "px": "1024", "cols": "12"}],
     "order": 1, "className": "", "visible": "true", "disabled": "false"})
for gid, name, width, order in [(G_LIVE, "Live sensors", "6", 1), (G_CTRL, "Control", "3", 2),
                                (G_HIST, "History (last hour)", "9", 3)]:
    add({"id": gid, "type": "ui-group", "name": name, "page": UI_PAGE, "width": width,
         "height": "1", "order": order, "showTitle": True, "className": "",
         "visible": "true", "disabled": "false", "groupType": "default"})

# ---------------------------------------------------------------- helpers
def mqtt_in(id_, leaf, x, y, wires, datatype="auto-detect", name=None):
    add({"id": id_, "type": "mqtt in", "z": TAB, "name": name or leaf, "topic": T(leaf),
         "qos": "1", "datatype": datatype, "broker": BROKER, "nl": False, "rap": True,
         "rh": 0, "inputs": 0, "x": x, "y": y, "wires": [wires]})

def mqtt_out(id_, leaf, x, y, z=TAB, retain="false", name=None):
    add({"id": id_, "type": "mqtt out", "z": z, "name": name or leaf, "topic": T(leaf),
         "qos": "1", "retain": retain, "respTopic": "", "contentType": "", "userProps": "",
         "correl": "", "expiry": "", "broker": BROKER, "x": x, "y": y, "wires": []})

def gauge(id_, title, units, mn, mx, segs, order, x, y, gtype="gauge-half"):
    add({"id": id_, "type": "ui-gauge", "z": TAB, "name": title, "group": G_LIVE,
         "order": order, "width": 2, "height": 3, "gtype": gtype, "gstyle": "needle",
         "title": title, "units": units, "icon": "", "prefix": "", "suffix": "",
         "segments": [{"from": str(f), "color": c} for f, c in segs], "min": mn, "max": mx,
         "sizeThickness": 16, "sizeGap": 4, "sizeKeyThickness": 8, "styleRounded": True,
         "styleGlow": False, "className": "", "x": x, "y": y, "wires": []})

def debug(id_, name, x, y, z=TAB):
    add({"id": id_, "type": "debug", "z": z, "name": name, "active": True, "tosidebar": True,
         "console": False, "tostatus": False, "complete": "payload", "targetType": "msg",
         "statusVal": "", "statusType": "auto", "x": x, "y": y, "wires": []})

def comment(id_, text, x, y, info="", z=TAB):
    add({"id": id_, "type": "comment", "z": z, "name": text, "info": info, "x": x, "y": y,
         "wires": []})

def text(id_, label, order, x, y):
    add({"id": id_, "type": "ui-text", "z": TAB, "group": G_CTRL, "order": order, "width": 0,
         "height": 0, "name": label, "label": label, "format": "{{msg.payload}}",
         "layout": "row-spread", "style": False, "font": "", "fontSize": 16,
         "color": "#334155", "wrapText": False, "className": "", "x": x, "y": y, "wires": []})

# ---------------------------------------------------------------- main tab
comment("ws_c1", "Stage 2 + 3) MQTT sensors: ESP32 -> broker -> here", 230, 40,
        f"Subscribes to ws/{G}/sensors (JSON). The function splits it into one message per "
        "reading, with msg.topic as the series name for the chart. Stage 1 (HTTP) feeds the "
        "same function, so the dashboard works in every stage.")
mqtt_in("ws_in_sensors", "sensors", 130, 100, ["ws_fn_split", "ws_dbg_sensors"], datatype="json")
debug("ws_dbg_sensors", "raw sensor JSON", 380, 60)
add({"id": "ws_fn_split", "type": "function", "z": TAB, "name": "split readings",
     "func": "const d = msg.payload;\n"
             "// one output per reading; null means the sensor failed (e.g. DHT not wired)\n"
             "const out = (v, topic) => (v === null || v === undefined) ? null : { payload: v, topic };\n"
             "return [\n"
             "    out(d.temperature, \"Temperature\"),\n"
             "    out(d.humidity, \"Humidity\"),\n"
             "    out(d.light, \"Light\"),\n"
             "    out(d.rssi, \"RSSI\")\n"
             "];",
     "outputs": 4, "timeout": 0, "noerr": 0, "initialize": "", "finalize": "", "libs": [],
     "outputLabels": ["temperature", "humidity", "light", "rssi"],
     "x": 370, "y": 140, "wires": [["ws_g_temp", "ws_chart"], ["ws_g_hum", "ws_chart"],
                                   ["ws_g_light"], ["ws_t_rssi"]]})
gauge("ws_g_temp", "Temperature", "°C", 0, 50,
      [(0, "#3b82f6"), (20, "#22c55e"), (32, "#f59e0b"), (40, "#ef4444")], 1, 620, 80)
gauge("ws_g_hum", "Humidity", "%", 0, 100, [(0, "#f59e0b"), (30, "#22c55e"), (70, "#3b82f6")],
      2, 620, 120)
gauge("ws_g_light", "Light", "%", 0, 100, [(0, "#334155"), (30, "#a3a3a3"), (70, "#facc15")],
      3, 610, 160, gtype="gauge-34")
add({"id": "ws_chart", "type": "ui-chart", "z": TAB, "group": G_HIST, "name": "history",
     "label": "Temperature & humidity", "order": 1, "chartType": "line", "category": "topic",
     "categoryType": "msg", "xAxisLabel": "", "xAxisProperty": "", "xAxisPropertyType": "timestamp",
     "xAxisType": "time", "xAxisFormat": "", "xAxisFormatType": "auto", "xmin": "", "xmax": "",
     "yAxisLabel": "", "yAxisProperty": "payload", "yAxisPropertyType": "msg", "ymin": "",
     "ymax": "", "bins": 10, "action": "append", "stackSeries": False, "pointShape": "circle",
     "pointRadius": 3, "showLegend": True, "removeOlder": 1, "removeOlderUnit": "3600",
     "removeOlderPoints": "", "colors": ["#ef4444", "#3b82f6", "#22c55e", "#f59e0b",
                                         "#a855f7", "#14b8a6", "#ec4899", "#64748b", "#0ea5e9"],
     "textColor": ["#666666"], "textColorDefault": True, "gridColor": ["#e5e5e5"],
     "gridColorDefault": True, "width": 9, "height": 5, "className": "",
     "interpolation": "linear", "x": 610, "y": 200, "wires": [[]]})

comment("ws_c2", "MQTT device status + control (two-way)", 210, 280,
        "The switch is 'decoupled': it shows the state the ESP32 REPORTS on led/state, "
        "not just what you clicked. Clicking it publishes ON/OFF to led/set.")
mqtt_in("ws_in_status", "status", 130, 340, ["ws_t_status"], datatype="utf8")
text("ws_t_status", "Device", 1, 360, 340)
text("ws_t_rssi", "Wi-Fi RSSI (dBm)", 3, 620, 240)
mqtt_in("ws_in_ledstate", "led/state", 140, 400, ["ws_sw_led"], datatype="utf8")
add({"id": "ws_sw_led", "type": "ui-switch", "z": TAB, "name": "LED", "label": "LED",
     "group": G_CTRL, "order": 2, "width": 0, "height": 0, "passthru": False, "decouple": True,
     "topic": "topic", "topicType": "msg", "style": "", "className": "", "layout": "row-spread",
     "clickableArea": "switch", "onvalue": "ON", "onvalueType": "str", "onicon": "",
     "oncolor": "", "offvalue": "OFF", "offvalueType": "str", "officon": "", "offcolor": "",
     "x": 350, "y": 400, "wires": [["ws_out_ledset", "ws_h_ledcmd", "ws_w_out"]]})
mqtt_out("ws_out_ledset", "led/set", 540, 400)
mqtt_in("ws_in_button", "button", 130, 460, ["ws_notify"], datatype="utf8")
add({"id": "ws_notify", "type": "ui-notification", "z": TAB, "ui": UI_BASE,
     "position": "top right", "colorDefault": True, "color": "#000000", "displayTime": "3",
     "showCountdown": True, "outputs": 0, "allowDismiss": True, "dismissText": "Close",
     "allowConfirm": False, "confirmText": "Confirm", "raw": False, "className": "",
     "name": "button toast", "x": 370, "y": 460, "wires": []})

# ---------------------------------------------------------------- stage 1: HTTP (same tab, top)
# Everything above is shifted down by MQTT_Y so the HTTP stage sits on top.
MQTT_Y = 480
for n in nodes:
    if n.get("z") == TAB and "y" in n:
        n["y"] += MQTT_Y

def http_in(id_, method, url, x, y, wires, name=None):
    add({"id": id_, "type": "http in", "z": TAB, "name": name or f"{method.upper()} {url}",
         "url": url, "method": method, "upload": False, "skipBodyParsing": False,
         "swaggerDoc": "", "x": x, "y": y, "wires": [wires]})

def func(id_, name, code, x, y, wires, outputs=1, labels=None, z=TAB):
    add({"id": id_, "type": "function", "z": z, "name": name, "func": code,
         "outputs": outputs, "timeout": 0, "noerr": 0, "initialize": "", "finalize": "",
         "libs": [], "outputLabels": labels or [], "x": x, "y": y, "wires": wires})

comment("ws_hc1", "Stage 1) HTTP: ESP32 POSTs JSON to /api/sensors", 230, 40,
        "The ESP32 sends the same JSON it would publish on MQTT:\n\n"
        "    POST /api/sensors  {\"temperature\":27.5,\"humidity\":61,\"light\":40,\"led\":false,...}\n\n"
        "The reply carries the LED the dashboard wants: {\"ok\":true,\"led\":\"ON\"}.\n\n"
        "Note: these endpoints have no login. Anyone who knows the URL can post fake "
        "readings. MQTT with a username and password (stage 3) fixes that.")
http_in("ws_h_post", "post", "/api/sensors", 140, 100, ["ws_h_body"])
func("ws_h_body", "check + remember",
     "let d = msg.payload;\n"
     "if (typeof d === \"string\") { try { d = JSON.parse(d); } catch (e) { d = null; } }\n"
     "if (!d || typeof d !== \"object\") {\n"
     "    msg.statusCode = 400;\n"
     "    msg.payload = { ok: false, error: \"send JSON with Content-Type: application/json\" };\n"
     "    return [null, null, msg];\n"
     "}\n"
     "flow.set(\"last\", { ...d, at: new Date().toISOString() });\n"
     "// reply on the same request: tell the ESP32 what the dashboard wants\n"
     "msg.statusCode = 200;\n"
     "const readings = { payload: d };\n"
     "const reported = (d.led === undefined) ? null : { payload: d.led ? \"ON\" : \"OFF\" };\n"
     "msg.payload = { ok: true, led: flow.get(\"led_cmd\") || \"OFF\" };\n"
     "return [readings, reported, msg];",
     360, 100, [["ws_fn_split", "ws_h_dbg", "ws_h_alive"], ["ws_sw_led"], ["ws_h_resp"]],
     outputs=3, labels=["readings", "LED the board reports", "HTTP reply"])
debug("ws_h_dbg", "HTTP body", 610, 60)
add({"id": "ws_h_alive", "type": "trigger", "z": TAB, "name": "online until 30 s of silence",
     "op1": "online (HTTP)", "op2": "offline: no POST for 30 s", "op1type": "str",
     "op2type": "str", "duration": "30", "extend": True, "overrideDelay": False, "units": "s",
     "reset": "", "bytopic": "all", "topic": "topic", "outputs": 1, "x": 650, "y": 140,
     "wires": [["ws_t_status"]]})
add({"id": "ws_h_resp", "type": "http response", "z": TAB, "name": "reply", "statusCode": "",
     "headers": {}, "x": 870, "y": 200, "wires": []})

http_in("ws_h_get_led", "get", "/api/led", 130, 200, ["ws_h_led"])
func("ws_h_led", "wanted LED",
     "// the ESP32 polls this: Node-RED cannot call the board, it sits behind the router\n"
     "msg.payload = flow.get(\"led_cmd\") || \"OFF\";\n"
     "msg.headers = { \"Content-Type\": \"text/plain\", \"Cache-Control\": \"no-store\" };\n"
     "// the switch shows what the board has just fetched: watch it lag behind your click\n"
     "return [msg, { payload: msg.payload }];", 360, 200, [["ws_h_resp"], ["ws_sw_led"]],
     outputs=2, labels=["HTTP reply", "what the board got"])
http_in("ws_h_get_last", "get", "/api/sensors", 140, 240, ["ws_h_last"])
func("ws_h_last", "last reading",
     "// open https://<your-app>.onrender.com/api/sensors in a browser\n"
     "msg.payload = flow.get(\"last\") || { error: \"nothing posted yet\" };\n"
     "msg.headers = { \"Cache-Control\": \"no-store\" };\n"
     "return msg;", 360, 240, [["ws_h_resp"]])
add({"id": "ws_h_ledcmd", "type": "change", "z": TAB, "name": "remember wanted LED",
     "rules": [{"t": "set", "p": "led_cmd", "pt": "flow", "to": "payload", "tot": "msg"}],
     "action": "", "property": "", "from": "", "to": "", "reg": False,
     "x": 790, "y": 400 + MQTT_Y + 50, "wires": [[]]})
comment("ws_wc1", "Lab 10) WebSocket: wss://<app>/ws/esp32", 220, 320,
        "The ESP32 (lab10_nodered_websocket) keeps one WebSocket open. It sends sensor JSON "
        "every 5 s and gets ON/OFF the moment you flip the switch. It echoes ON/OFF back, "
        "which moves the (decoupled) switch.")
add({"id": "ws_wsl", "type": "websocket-listener", "path": "/ws/esp32", "wholemsg": "false"})
add({"id": "ws_w_in", "type": "websocket in", "z": TAB, "name": "/ws/esp32", "server": "ws_wsl",
     "client": "", "x": 130, "y": 380, "wires": [["ws_w_parse", "ws_w_dbg"]]})
func("ws_w_parse", "readings or LED echo",
     "const text = String(msg.payload);\n"
     "if (text === \"ON\" || text === \"OFF\") return [null, { payload: text }];\n"
     "let d;\n"
     "try { d = JSON.parse(text); } catch (e) { return null; }\n"
     "flow.set(\"last\", { ...d, at: new Date().toISOString() });\n"
     "return [{ payload: d }, null];", 360, 380, [["ws_fn_split"], ["ws_sw_led"]],
     outputs=2, labels=["readings", "LED the board reports"])
debug("ws_w_dbg", "WebSocket in", 350, 340)
add({"id": "ws_w_out", "type": "websocket out", "z": TAB, "name": "to ESP32", "server": "ws_wsl",
     "client": "", "x": 760, "y": 400 + MQTT_Y, "wires": []})
comment("ws_hc2", "The LED switch below feeds HTTP, WebSocket and MQTT", 240, 440,
        "Clicking the dashboard switch stores ON/OFF in flow.led_cmd (GET /api/led, Lab 9), "
        "sends it down the WebSocket (Lab 10) and publishes it to led/set (Labs 12, 13).")

# ---------------------------------------------------------------- simulator tab
comment("ws_sc1", "Fake ESP32: talks HTTP or MQTT, like the real firmware", 240, 40,
        "Click **use HTTP** or **use MQTT** to pick the stage. HTTP mode posts to this "
        "Node-RED's own /api/sensors and takes the wanted LED from the reply.", z=SIM)
add({"id": "ws_sim_tick", "type": "inject", "z": SIM, "name": "every 5 s",
     "props": [{"p": "payload"}], "repeat": "5", "crontab": "", "once": True, "onceDelay": "1",
     "topic": "", "payload": "", "payloadType": "date", "x": 140, "y": 100,
     "wires": [["ws_sim_fake"]]})
for i, mode in enumerate(["http", "mqtt"]):
    add({"id": f"ws_sim_mode_{mode}", "type": "inject", "z": SIM, "name": f"use {mode.upper()}",
         "props": [{"p": "payload"}], "repeat": "", "crontab": "", "once": mode == "http",
         "onceDelay": "0.5", "topic": "", "payload": mode, "payloadType": "str",
         "x": 130 + i * 140, "y": 300, "wires": [["ws_sim_setmode"]]})
add({"id": "ws_sim_setmode", "type": "function", "z": SIM, "name": "set mode",
     "func": "flow.set(\"mode\", msg.payload);\n"
             "node.status({ fill: \"blue\", shape: \"dot\", text: msg.payload });\n"
             "return null;",
     "outputs": 0, "timeout": 0, "noerr": 0, "initialize": "", "finalize": "", "libs": [],
     "x": 470, "y": 300, "wires": []})
add({"id": "ws_sim_fake", "type": "function", "z": SIM, "name": "fake readings",
     "func": "const start = context.get(\"start\") || Date.now();\n"
             "context.set(\"start\", start);\n"
             "const t = 27 + 3 * Math.sin(Date.now() / 60000) + Math.random();\n"
             "const h = 60 + 10 * Math.cos(Date.now() / 90000) + Math.random() * 2;\n"
             "msg.payload = {\n"
             "    temperature: Math.round(t * 10) / 10,\n"
             "    humidity: Math.round(h * 10) / 10,\n"
             "    light: Math.round(50 + 40 * Math.sin(Date.now() / 30000)),\n"
             "    led: flow.get(\"led\") === \"ON\",\n"
             "    rssi: -55 - Math.round(Math.random() * 10),\n"
             "    uptime: Math.round((Date.now() - start) / 1000)\n"
             "};\n"
             "if (flow.get(\"mode\") !== \"http\") return [msg, null];\n"
             "// same machine: post to our own http-in node\n"
             "msg.url = \"http://127.0.0.1:\" + (env.get(\"PORT\") || 1880) + \"/api/sensors\";\n"
             "msg.method = \"POST\";\n"
             "return [null, msg];",
     "outputs": 2, "outputLabels": ["MQTT", "HTTP"], "timeout": 0, "noerr": 0, "initialize": "", "finalize": "", "libs": [],
     "x": 330, "y": 100, "wires": [["ws_sim_out_sensors"], ["ws_sim_post"]]})
add({"id": "ws_sim_post", "type": "http request", "z": SIM, "name": "POST /api/sensors",
     "method": "use", "ret": "obj", "paytoqs": "ignore", "url": "", "tls": "",
     "persist": False, "proxy": "", "insecureHTTPParser": False, "authType": "",
     "senderr": False, "headers": [], "x": 550, "y": 360, "wires": [["ws_sim_reply"]]})
add({"id": "ws_sim_reply", "type": "function", "z": SIM, "name": "LED from reply",
     "func": "if (msg.statusCode !== 200 || !msg.payload || !msg.payload.led) {\n"
             "    node.status({ fill: \"red\", shape: \"ring\", text: \"HTTP \" + msg.statusCode });\n"
             "    return null;\n"
             "}\n"
             "flow.set(\"led\", msg.payload.led);\n"
             "node.status({ fill: msg.payload.led === \"ON\" ? \"yellow\" : \"grey\", shape: \"dot\", text: \"LED \" + msg.payload.led });\n"
             "return null;",
     "outputs": 0, "timeout": 0, "noerr": 0, "initialize": "", "finalize": "", "libs": [],
     "x": 760, "y": 360, "wires": []})
mqtt_out("ws_sim_out_sensors", "sensors", 530, 100, z=SIM, name="sensors")
add({"id": "ws_sim_online", "type": "inject", "z": SIM, "name": "online",
     "props": [{"p": "payload"}], "repeat": "", "crontab": "", "once": True, "onceDelay": "1",
     "topic": "", "payload": "online", "payloadType": "str", "x": 130, "y": 160,
     "wires": [["ws_sim_out_status"]]})
mqtt_out("ws_sim_out_status", "status", 520, 160, z=SIM, retain="true", name="status")
add({"id": "ws_sim_in_ledset", "type": "mqtt in", "z": SIM, "name": "led/set",
     "topic": T("led/set"), "qos": "1", "datatype": "utf8", "broker": BROKER, "nl": False,
     "rap": True, "rh": 0, "inputs": 0, "x": 130, "y": 220, "wires": [["ws_sim_led"]]})
add({"id": "ws_sim_led", "type": "function", "z": SIM, "name": "apply LED",
     "func": "let cmd = String(msg.payload).trim().toUpperCase();\n"
             "let led = flow.get(\"led\") || \"OFF\";\n"
             "if (cmd === \"TOGGLE\") led = (led === \"ON\") ? \"OFF\" : \"ON\";\n"
             "else if ([\"ON\", \"1\", \"TRUE\"].includes(cmd)) led = \"ON\";\n"
             "else if ([\"OFF\", \"0\", \"FALSE\"].includes(cmd)) led = \"OFF\";\n"
             "else return null;\n"
             "flow.set(\"led\", led);\n"
             "node.status({ fill: led === \"ON\" ? \"yellow\" : \"grey\", shape: \"dot\", text: led });\n"
             "msg.payload = led;\n"
             "return msg;",
     "outputs": 1, "timeout": 0, "noerr": 0, "initialize": "", "finalize": "", "libs": [],
     "x": 320, "y": 220, "wires": [["ws_sim_out_ledstate"]]})
mqtt_out("ws_sim_out_ledstate", "led/state", 530, 220, z=SIM, retain="true", name="led/state")

# ---------------------------------------------------------------- AI tab: "Ask your device"
# Chat on the dashboard -> Groq (an AI model in the cloud) -> may switch the LED over MQTT.
# The JS and the chat widget live in node-red/ai/ so they are readable on their own.
import os
AI, G_AI = "ws_ai_tab", "ws_grp_ai"
here = os.path.dirname(os.path.abspath(__file__))
src = lambda name: open(os.path.join(here, "ai", name), encoding="utf-8").read()

add({"id": AI, "type": "tab", "label": "AI", "disabled": False,
     "info": "**Ask your device.** Type in the chat on the dashboard. Node-RED sends your question, "
             "the latest sensor reading and the LED state to an AI model (Groq). The AI answers, and "
             "can switch the LED by itself.\n\n"
             "**Setup:** get a free key at https://console.groq.com/keys, then double-click this tab, "
             "*Environment variables*, set `GROQ_API_KEY` (type: credential), Done, Deploy.\n\n"
             "Optional: `GROQ_MODEL` (default `openai/gpt-oss-20b`).",
     "env": [{"name": "GROQ_API_KEY", "value": "", "type": "cred"}]})
add({"id": G_AI, "type": "ui-group", "name": "Ask your device (AI)", "page": UI_PAGE, "width": "6",
     "height": "1", "order": 4, "showTitle": True, "className": "", "visible": "true",
     "disabled": "false", "groupType": "default"})

comment("ws_ai_c1", "AI) dashboard chat -> Groq -> answer (and maybe led/set)", 250, 40,
        "1. **ask the AI** builds the request: system prompt with the latest reading, chat history, "
        "and one tool (`set_led`).\n2. **Groq** is a plain HTTP request, like the ESP32's POST in Lab 8.\n"
        "3. **read the answer**: if the AI called `set_led`, publish led/set and ask the AI again for "
        "its final words; otherwise show the answer.", z=AI)
add({"id": "ws_ai_in_sensors", "type": "mqtt in", "z": AI, "name": "sensors", "topic": T("sensors"),
     "qos": "1", "datatype": "json", "broker": BROKER, "nl": False, "rap": True, "rh": 0,
     "inputs": 0, "x": 120, "y": 100, "wires": [["ws_ai_mem"]]})
func("ws_ai_mem", "remember reading",
     "flow.set(\"last\", { data: msg.payload, at: Date.now() });\nreturn null;",
     330, 100, [], outputs=0, z=AI)
add({"id": "ws_ai_in_led", "type": "mqtt in", "z": AI, "name": "led/state", "topic": T("led/state"),
     "qos": "1", "datatype": "utf8", "broker": BROKER, "nl": False, "rap": True, "rh": 0,
     "inputs": 0, "x": 120, "y": 150, "wires": [["ws_ai_led"]]})
func("ws_ai_led", "remember LED", "flow.set(\"led\", String(msg.payload));\nreturn null;",
     330, 150, [], outputs=0, z=AI)

add({"id": "ws_ai_chat", "type": "ui-template", "z": AI, "group": G_AI, "page": "", "ui": "",
     "name": "chat", "order": 1, "width": 0, "height": 0, "head": "", "format": src("chat.vue"),
     "storeOutMessages": False, "passthru": False, "resendOnRefresh": False, "templateScope": "local",
     "className": "", "x": 110, "y": 240, "wires": [["ws_ai_ask"]]})
func("ws_ai_ask", "ask the AI", src("ask.js"), 290, 240,
     [["ws_ai_groq"], ["ws_ai_chat"], ["ws_ai_chat"]], outputs=3,
     labels=["request to Groq", "your question (to the chat)", "error (to the chat)"], z=AI)
add({"id": "ws_ai_groq", "type": "http request", "z": AI, "name": "Groq",
     "method": "POST", "ret": "obj", "paytoqs": "ignore",
     "url": "https://api.groq.com/openai/v1/chat/completions", "tls": "", "persist": False,
     "proxy": "", "insecureHTTPParser": False, "authType": "", "senderr": False, "headers": [],
     "x": 470, "y": 240, "wires": [["ws_ai_answer"]]})
func("ws_ai_answer", "read the answer", src("answer.js"), 650, 240,
     [["ws_ai_out_led", "ws_ai_dbg"], ["ws_ai_groq"], ["ws_ai_chat"]], outputs=3,
     labels=["led/set", "ask again (after the tool)", "answer (to the chat)"], z=AI)
add({"id": "ws_ai_out_led", "type": "mqtt out", "z": AI, "name": "led/set", "topic": T("led/set"),
     "qos": "1", "retain": "false", "respTopic": "", "contentType": "", "userProps": "",
     "correl": "", "expiry": "", "broker": BROKER, "x": 870, "y": 200, "wires": []})
debug("ws_ai_dbg", "AI switched the LED", 900, 160, z=AI)
add({"id": "ws_ai_catch", "type": "catch", "z": AI, "name": "AI errors", "scope": ["ws_ai_groq", "ws_ai_ask", "ws_ai_answer"],
     "uncaught": False, "x": 120, "y": 320, "wires": [["ws_ai_err"]]})
func("ws_ai_err", "explain error",
     "return { payload: { role: \"assistant\", text: \"Something went wrong: \" + (msg.error && msg.error.message || \"unknown error\") } };",
     310, 320, [["ws_ai_chat"]], z=AI)

with open(a.out, "w") as f:
    json.dump(nodes, f, indent=2, ensure_ascii=False)
    f.write("\n")
print(f"wrote {a.out}: {len(nodes)} nodes, group={G}, broker={a.broker}:{a.port}, "
      f"tls={a.tls}, sim={a.sim}")

# ---------------------------------------------------------------- camera-flow.json (instructor demo)
# ESP32-CAM -> wss://<app>/cam (JPEG frames) -> dashboard card with live objects found in the
# browser (TensorFlow.js) and an "Ask" box that sends the frame to a vision model (Groq).
# Import it after starter-flow.json: it reuses the same dashboard page.
CAM, G_CAM = "ws_cam_tab", "ws_grp_cam"
cam = []
cadd = cam.append
cadd({"id": CAM, "type": "tab", "label": "Camera (AI demo)", "disabled": False,
      "info": "**ESP32-CAM + AI.** The camera (firmware/ai_cam_stream) sends JPEG frames to "
              "`wss://<app>/cam`. The dashboard card shows the stream; *Find objects* runs a "
              "TensorFlow.js model in the viewer's browser, *Ask* sends the newest frame to a vision "
              "model on Groq.\n\nSetup: double-click this tab, *Environment variables*, set "
              "`GROQ_API_KEY`. Optional `GROQ_VISION_MODEL` (default `qwen/qwen3.8-27b`).",
      "env": [{"name": "GROQ_API_KEY", "value": "", "type": "cred"}]})
cadd({"id": G_CAM, "type": "ui-group", "name": "ESP32-CAM + AI", "page": UI_PAGE, "width": "6",
      "height": "1", "order": 5, "showTitle": True, "className": "", "visible": "true",
      "disabled": "false", "groupType": "default"})
cadd({"id": "ws_cam_wsl", "type": "websocket-listener", "path": "/cam", "wholemsg": "false"})
cadd({"id": "ws_cam_c1", "type": "comment", "z": CAM, "name": "ESP32-CAM -> /cam -> dashboard (+ AI)",
      "info": "", "x": 210, "y": 40, "wires": []})
cadd({"id": "ws_cam_in", "type": "websocket in", "z": CAM, "name": "/cam", "server": "ws_cam_wsl",
      "client": "", "x": 110, "y": 100, "wires": [["ws_cam_frame"]]})
def cfunc(id_, name, code, x, y, wires, outputs=1):
    cadd({"id": id_, "type": "function", "z": CAM, "name": name, "func": code, "outputs": outputs,
          "timeout": 0, "noerr": 0, "initialize": "", "finalize": "", "libs": [], "x": x, "y": y,
          "wires": wires})
cfunc("ws_cam_frame", "keep newest frame", src("cam_frame.js"), 300, 100, [["ws_cam_ui"]])
cadd({"id": "ws_cam_ui", "type": "ui-template", "z": CAM, "group": G_CAM, "page": "", "ui": "",
      "name": "camera card", "order": 1, "width": 0, "height": 0, "head": "", "format": src("cam.vue"),
      "storeOutMessages": False, "passthru": False, "resendOnRefresh": False, "templateScope": "local",
      "className": "", "x": 510, "y": 100, "wires": [["ws_cam_ask"]]})
cfunc("ws_cam_ask", "ask about the frame", src("cam_ask.js"), 310, 180, [["ws_cam_groq"], ["ws_cam_ui"]], outputs=2)
cadd({"id": "ws_cam_groq", "type": "http request", "z": CAM, "name": "Groq vision", "method": "POST",
      "ret": "obj", "paytoqs": "ignore", "url": "https://api.groq.com/openai/v1/chat/completions",
      "tls": "", "persist": False, "proxy": "", "insecureHTTPParser": False, "authType": "",
      "senderr": False, "headers": [], "x": 510, "y": 180, "wires": [["ws_cam_answer"]]})
cfunc("ws_cam_answer", "answer to the card", src("cam_answer.js"), 710, 180, [["ws_cam_ui"]])
with open(os.path.join(here, "camera-flow.json"), "w") as f:
    json.dump(cam, f, indent=2, ensure_ascii=False)
    f.write("\n")
print(f"wrote camera-flow.json: {len(cam)} nodes")
