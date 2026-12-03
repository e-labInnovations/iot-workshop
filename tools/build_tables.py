#!/usr/bin/env python3
"""Insert / update two generated tables on every lab and extra page in docs/code/.

  <!-- libs:start --> ... <!-- libs:end -->        "Libraries to install", from the sketch's #include lines,
                                                    at the end of the page's "## Libraries" section.
  <!-- palette:start --> ... <!-- palette:end -->  "Palette (Node-RED nodes this needs)", from nodered-flow.json,
                                                    near the top of "## The Node-RED side".

Re-runnable: running it twice changes nothing. Run from the repo root:  python3 tools/build_tables.py
"""
import glob
import json
import os
import re

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(root)

CORE_VER = "core 3.3.7"
CORE_INSTALL = "Nothing to install (comes with esp32 core 3.3.7)"
CORE_AUTHOR = "Built into ESP32 Arduino core (Espressif)"
GH = "https://github.com/espressif/arduino-esp32/tree/master/libraries/"
# include -> list of rows (library, author, install, version, github)
LIBS = {
    "WiFi.h": [("WiFi", CORE_AUTHOR, CORE_INSTALL, CORE_VER, f"[arduino-esp32/WiFi]({GH}WiFi)")],
    "WebServer.h": [("WebServer", CORE_AUTHOR, CORE_INSTALL, CORE_VER, f"[arduino-esp32/WebServer]({GH}WebServer)")],
    "HTTPClient.h": [("HTTPClient", CORE_AUTHOR, CORE_INSTALL, CORE_VER, f"[arduino-esp32/HTTPClient]({GH}HTTPClient)")],
    "WiFiClientSecure.h": [("WiFiClientSecure", CORE_AUTHOR, CORE_INSTALL, CORE_VER, f"[arduino-esp32/NetworkClientSecure]({GH}NetworkClientSecure)")],
    "esp_camera.h": [("esp32-camera", CORE_AUTHOR, CORE_INSTALL, CORE_VER, "[espressif/esp32-camera](https://github.com/espressif/esp32-camera)")],
    "WebSocketsServer.h": [("WebSockets", "Markus Sattler", "Library Manager: search `WebSockets`, pick the one *by Markus Sattler*", "2.7.2",
                            "[Links2004/arduinoWebSockets](https://github.com/Links2004/arduinoWebSockets)")],
    "WebSocketsClient.h": [("WebSockets", "Markus Sattler", "Library Manager: search `WebSockets`, pick the one *by Markus Sattler*", "2.7.2",
                            "[Links2004/arduinoWebSockets](https://github.com/Links2004/arduinoWebSockets)")],
    "DHT.h": [("DHT sensor library", "Adafruit", "Library Manager: search `DHT sensor library`", "1.4.7",
               "[adafruit/DHT-sensor-library](https://github.com/adafruit/DHT-sensor-library)"),
              ("Adafruit Unified Sensor", "Adafruit", "Installed with the DHT library: click **Install all**", "1.1.15",
               "[adafruit/Adafruit_Sensor](https://github.com/adafruit/Adafruit_Sensor)")],
    "PubSubClient.h": [("PubSubClient", "Nick O'Leary", "Library Manager: search `PubSubClient`, pick the one *by Nick O'Leary*", "2.8",
                        "[knolleary/pubsubclient](https://github.com/knolleary/pubsubclient)")],
}
GITHUB_BLOB = "https://github.com/e-labInnovations/iot-workshop/blob/main/"

DASH = ("@flowfuse/node-red-dashboard", "☰ → Manage palette → Install → search `@flowfuse/node-red-dashboard`", "1.38.0")
TELE = ("node-red-contrib-telegrambot", "☰ → Manage palette → Install → search `node-red-contrib-telegrambot`", "19.0.5")
CORE = ("Node-RED (built in)", "Nothing to install", "4.1")
CONFIG_TYPES = {"tab", "mqtt-broker", "tls-config", "websocket-listener", "websocket-client", "ui-base", "ui-page", "ui-theme",
                "ui-group", "telegram bot", "subflow", "group"}
CORE_ORDER = ["inject", "debug", "comment", "function", "change", "switch", "template", "trigger", "delay", "catch", "status",
              "http in", "http response", "http request", "websocket in", "websocket out", "mqtt in", "mqtt out", "json", "split", "join"]


def package_of(t):
    if t.startswith("ui-"):
        return DASH
    if t.startswith("telegram"):
        return TELE
    return CORE


# ------------------------------------------------------------------ page -> sources
def sketches_for(page):
    """Returns (list of .ino paths, note or None)."""
    name = os.path.basename(page)
    m = re.match(r"lab(\d\d)\.md$", name)
    if m:
        n = m.group(1)
        if n == "14":
            return [], "Nothing new: Lab 14 runs the Lab 12 or Lab 13 sketch unchanged."
        inos = sorted(glob.glob(f"firmware/lab{n}_*/*.ino"))
        note = "The sketch the trainer generates (`lab15_tinyml_model.ino`) needs nothing extra either." if n == "15" else None
        return inos, note
    m = re.match(r"extra(\d\d)\.md$", name)
    if m:
        return sorted(glob.glob(f"firmware/extras/x{m.group(1)}_*/*.ino")), None
    if name == "ai-cam.md":
        return sorted(glob.glob("firmware/ai_cam_stream/*.ino")), None
    return [], None


def flow_for(page):
    name = os.path.basename(page)
    m = re.match(r"lab(\d\d)\.md$", name)
    if m:
        n = int(m.group(1))
        if n == 14:
            return "node-red/ai/nodered-flow.json"
        if 8 <= n <= 13:
            f = glob.glob(f"firmware/lab{n:02d}_*/nodered-flow.json")
            return f[0] if f else None
        return None
    m = re.match(r"extra(\d\d)\.md$", name)
    if m:
        f = glob.glob(f"firmware/extras/x{m.group(1)}_*/nodered-flow.json")
        return f[0] if f else None
    return None


# ------------------------------------------------------------------ table builders
def libs_block(page):
    inos, note = sketches_for(page)
    rows, seen, local = [], set(), []
    for ino in inos:
        for inc in re.findall(r'^\s*#include\s*[<"]([^>"]+)[>"]', open(ino, encoding="utf-8").read(), re.M):
            if inc in LIBS:
                for r in LIBS[inc]:
                    if r[0] not in seen:
                        seen.add(r[0]); rows.append(r)
            elif os.path.exists(os.path.join(os.path.dirname(ino), inc)):
                if inc not in seen:
                    seen.add(inc)
                    rel = os.path.join(os.path.dirname(ino), inc)
                    local.append((f"`{inc}` (in the sketch folder)", "this workshop", "Nothing to install: it sits next to the `.ino`", "-",
                                  f"[{rel}]({GITHUB_BLOB}{rel})"))
    rows.sort(key=lambda r: (r[1] != CORE_AUTHOR,))   # built-in first, then the ones to install
    rows += local
    out = ["<!-- libs:start -->", "", "### Libraries to install", ""]
    if not inos and note:
        out += [note, ""]
    else:
        if rows:
            out += ["| Library | Author | How to install | Tested version | GitHub |", "|---|---|---|---|---|"]
            out += [f"| {a} | {b} | {c} | {d} | {e} |" for a, b, c, d, e in rows]
            out.append("")
        if not any(r[1] not in (CORE_AUTHOR, "this workshop") for r in rows):
            out += ["Nothing to install from the Library Manager." if rows else
                    "Nothing to install from the Library Manager: this sketch uses only the ESP32 core itself.", ""]
        if note:
            out += [note, ""]
    out.append("<!-- libs:end -->")
    return "\n".join(out)


def palette_block(flow_path):
    nodes = json.load(open(flow_path, encoding="utf-8"))
    used = {}
    pkgs = []
    for n in nodes:
        t = n.get("type", "")
        if not t or t.startswith("subflow:"):
            continue
        p = package_of(t)
        if p not in pkgs:
            pkgs.append(p)
        if t not in CONFIG_TYPES:
            used.setdefault(p, [])
            if t not in used[p]:
                used[p].append(t)
    order = [CORE, DASH, TELE]
    pkgs = [p for p in order if p in pkgs or p is CORE]

    def sort_types(p, ts):
        if p is CORE:
            return sorted(ts, key=lambda t: (CORE_ORDER.index(t) if t in CORE_ORDER else 99, t))
        return sorted(ts)

    out = ["<!-- palette:start -->", "", "### Palette (Node-RED nodes this needs)", "",
           "| Package | Nodes used here | How to install | Tested version |", "|---|---|---|---|"]
    for p in pkgs:
        ts = sort_types(p, used.get(p, []))
        nodes_txt = ", ".join(f"`{t}`" for t in ts) if ts else "(config only)"
        out.append(f"| {p[0]} | {nodes_txt} | {p[1]} | {p[2]} |")
    out += ["", "<!-- palette:end -->"]
    return "\n".join(out)


# ------------------------------------------------------------------ insertion
def strip_block(s, tag):
    return re.sub(rf"\n*<!-- {tag}:start -->.*?<!-- {tag}:end -->\n*", "\n\n", s, flags=re.S)


def section_bounds(s, heading_re):
    m = re.search(heading_re, s, re.M)
    if not m:
        return None
    nxt = re.search(r"^## ", s[m.end():], re.M)
    end = m.end() + nxt.start() if nxt else len(s)
    return m.start(), m.end(), end


def insert_libs(s, block):
    b = section_bounds(s, r"^## Libraries[^\n]*$") or section_bounds(s, r"^## What you need[^\n]*$")
    if not b:
        return s, False
    _, _, end = b
    before, after = s[:end].rstrip("\n"), s[end:]
    return before + "\n\n" + block + "\n\n" + after.lstrip("\n"), True


def insert_palette(s, block):
    b = section_bounds(s, r"^## The Node-RED side[^\n]*$") or section_bounds(s, r"^## The flow[^\n]*$")
    if not b:
        return s, False
    _, hend, end = b
    sec = s[hend:end]
    m = re.search(r'^(<div class="flow-draw"></div>|!\[[^\]]*\]\([^)]*\))[ \t]*$', sec, re.M)
    sub = re.search(r"^### ", sec, re.M)
    if m and (not sub or m.start() < sub.start()):
        pos = hend + m.end()
    else:
        pos = hend
    before, after = s[:pos].rstrip("\n"), s[pos:]
    return before + "\n\n" + block + "\n\n" + after.lstrip("\n"), True


def main():
    pages = sorted(glob.glob("docs/code/lab[0-9][0-9].md")) + sorted(glob.glob("docs/code/extras/extra[0-9][0-9].md"))
    if os.path.exists("docs/code/ai-cam.md"):
        pages.append("docs/code/ai-cam.md")
    for page in pages:
        s0 = open(page, encoding="utf-8").read()
        s = strip_block(strip_block(s0, "libs"), "palette")
        s, ok_l = insert_libs(s, libs_block(page))
        flow = flow_for(page)
        ok_p = None
        if flow and os.path.exists(flow):
            s, ok_p = insert_palette(s, palette_block(flow))
        if not s.endswith("\n"):
            s += "\n"
        status = []
        if not ok_l:
            status.append("no Libraries section")
        if flow and ok_p is False:
            status.append("no Node-RED section")
        if s != s0:
            open(page, "w", encoding="utf-8").write(s)
            print("updated", page, *status)
        elif status:
            print("skipped", page, *status)


if __name__ == "__main__":
    main()
