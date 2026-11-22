#!/usr/bin/env python3
"""Generates starter-flow.json (single source of truth for the workshop flow).

    python3 build_flow.py            -> writes starter-flow.json
    python3 build_flow.py --group g05 --broker broker.emqx.io --out test.json

Students never need to run this; they import starter-flow.json.
"""
import argparse
import json

p = argparse.ArgumentParser()
p.add_argument("--group", default="g01")
p.add_argument("--broker", default="YOUR-DEPLOYMENT.emqxsl.com")
p.add_argument("--port", default="8883")
p.add_argument("--no-tls", action="store_true")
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
     "info": "ESP32 -> EMQX -> Node-RED dashboard.\n\n"
             "1. Double-click the **EMQX** broker config: set your deployment address, "
             "username and password (Security tab).\n"
             f"2. Every MQTT node uses the group prefix `ws/{G}/`. Change `{G}` to your group id "
             "(Ctrl+F helps).\n3. Deploy, then open /dashboard."})
add({"id": SIM, "type": "tab", "label": "Simulator (no hardware)", "disabled": not a.sim,
     "info": "Pretends to be an ESP32. Enable this tab (double-click the tab > Enabled) "
             "if your board is not ready yet. Disable it again once the real ESP32 is online."})

# ---------------------------------------------------------------- config nodes
add({"id": TLS, "type": "tls-config", "name": "System CAs", "cert": "", "key": "", "ca": "",
     "certname": "", "keyname": "", "caname": "", "servername": "", "verifyservercert": True,
     "alpnprotocol": ""})
add({"id": BROKER, "type": "mqtt-broker", "name": "EMQX", "broker": a.broker, "port": a.port,
     "tls": "" if a.no_tls else TLS, "clientid": "", "autoConnect": True,
     "usetls": not a.no_tls, "protocolVersion": "4", "keepalive": "60", "cleansession": True,
     "autoUnsubscribe": True, "birthTopic": "", "birthQos": "0", "birthRetain": "false",
     "birthPayload": "", "birthMsg": {}, "closeTopic": "", "closeQos": "0",
     "closeRetain": "false", "closePayload": "", "closeMsg": {}, "willTopic": "",
     "willQos": "0", "willRetain": "false", "willPayload": "", "willMsg": {},
     "userProps": "", "sessionExpiry": ""})
add({"id": UI_BASE, "type": "ui-base", "name": "IoT Workshop", "path": "/dashboard",
     "appIcon": "", "includeClientData": True,
     "acceptsClientConfig": ["ui-notification", "ui-control"], "showPathInSidebar": False,
     "headerContent": "page", "navigationStyle": "default", "titleBarStyle": "default"})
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
comment("ws_c1", "1) Sensors: ESP32 -> EMQX -> here", 190, 40,
        f"Subscribes to ws/{G}/sensors (JSON). The function splits it into one message per "
        "reading, with msg.topic as the series name for the chart.")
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

comment("ws_c2", "2) Device status + control (two-way)", 200, 280,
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
     "x": 350, "y": 400, "wires": [["ws_out_ledset"]]})
mqtt_out("ws_out_ledset", "led/set", 540, 400)
mqtt_in("ws_in_button", "button", 130, 460, ["ws_notify"], datatype="utf8")
add({"id": "ws_notify", "type": "ui-notification", "z": TAB, "ui": UI_BASE,
     "position": "top right", "colorDefault": True, "color": "#000000", "displayTime": "3",
     "showCountdown": True, "outputs": 0, "allowDismiss": True, "dismissText": "Close",
     "allowConfirm": False, "confirmText": "Confirm", "raw": False, "className": "",
     "name": "button toast", "x": 370, "y": 460, "wires": []})

# ---------------------------------------------------------------- simulator tab
comment("ws_sc1", "Fake ESP32: publishes like lab6_two_way_control.ino", 230, 40, z=SIM)
add({"id": "ws_sim_tick", "type": "inject", "z": SIM, "name": "every 5 s",
     "props": [{"p": "payload"}], "repeat": "5", "crontab": "", "once": True, "onceDelay": "1",
     "topic": "", "payload": "", "payloadType": "date", "x": 140, "y": 100,
     "wires": [["ws_sim_fake"]]})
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
             "return msg;",
     "outputs": 1, "timeout": 0, "noerr": 0, "initialize": "", "finalize": "", "libs": [],
     "x": 330, "y": 100, "wires": [["ws_sim_out_sensors"]]})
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

with open(a.out, "w") as f:
    json.dump(nodes, f, indent=2, ensure_ascii=False)
    f.write("\n")
print(f"wrote {a.out}: {len(nodes)} nodes, group={G}, broker={a.broker}:{a.port}, "
      f"tls={not a.no_tls}, sim={a.sim}")
