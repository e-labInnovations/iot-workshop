#!/usr/bin/env python3
"""Build the ESP32 pinout diagrams for docs/pinout.md.

Writes _includes/pinout-38.svg (board drawing: assets/pinout/esp32-38pin-board.svg, Fritzing part
"ESP32S-HiLetgo" by Stephen Lilley) and _includes/pinout-30.svg (DOIT DevKit V1, board drawn here).
Pin functions follow the ESP32 datasheet (ESP32-WROOM-32). Run from the repo root:

    python3 tools/build_pinout.py
"""
import os
import re
from html import escape

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# function tags: (category, text)
def G(n, *tags, name=None):
    return {"name": name or f"GPIO{n}", "gpio": n, "tags": list(tags)}

def P(name, cat):
    return {"name": name, "gpio": None, "tags": [], "cat": cat}

FLASH = ("flash", "flash: don't use")
IN = ("inonly", "input only")
PINS = {
    "3V3": P("3V3", "power"), "5V": P("5V", "power"), "GND": P("GND", "gnd"), "EN": P("EN", "en"),
    36: G(36, IN, ("adc", "ADC1_0"), name="VP"),
    39: G(39, IN, ("adc", "ADC1_3"), name="VN"),
    34: G(34, IN, ("adc", "ADC1_6"), ("ws", "LDR")),
    35: G(35, IN, ("adc", "ADC1_7")),
    32: G(32, ("adc", "ADC1_4"), ("touch", "T9")),
    33: G(33, ("adc", "ADC1_5"), ("touch", "T8")),
    25: G(25, ("adc", "ADC2_8"), ("dac", "DAC1")),
    26: G(26, ("adc", "ADC2_9"), ("dac", "DAC2")),
    27: G(27, ("adc", "ADC2_7"), ("touch", "T7")),
    14: G(14, ("adc", "ADC2_6"), ("touch", "T6"), ("spi", "HSPI CLK")),
    12: G(12, ("adc", "ADC2_5"), ("touch", "T5"), ("spi", "HSPI MISO"), ("boot", "boot: LOW")),
    13: G(13, ("adc", "ADC2_4"), ("touch", "T4"), ("spi", "HSPI MOSI")),
    9: G(9, FLASH, name="SD2"), 10: G(10, FLASH, name="SD3"), 11: G(11, FLASH, name="CMD"),
    6: G(6, FLASH, name="CLK"), 7: G(7, FLASH, name="SD0"), 8: G(8, FLASH, name="SD1"),
    23: G(23, ("spi", "VSPI MOSI")),
    22: G(22, ("i2c", "SCL")),
    1: G(1, ("uart", "USB serial"), name="TX0"),
    3: G(3, ("uart", "USB serial"), name="RX0"),
    21: G(21, ("i2c", "SDA")),
    19: G(19, ("spi", "VSPI MISO"), ("ws", "Button")),
    18: G(18, ("spi", "VSPI CLK")),
    5: G(5, ("spi", "VSPI CS"), ("boot", "boot")),
    17: G(17, ("uart", "TX2")),
    16: G(16, ("uart", "RX2")),
    4: G(4, ("adc", "ADC2_0"), ("touch", "T0"), ("ws", "DHT11")),
    0: G(0, ("adc", "ADC2_1"), ("touch", "T1"), ("boot", "BOOT button")),
    2: G(2, ("adc", "ADC2_2"), ("touch", "T2"), ("boot", "boot"), ("ws", "LED")),
    15: G(15, ("adc", "ADC2_3"), ("touch", "T3"), ("spi", "HSPI CS"), ("boot", "boot")),
}
BOARD_38 = {
    "left": ["3V3", "EN", 36, 39, 34, 35, 32, 33, 25, 26, 27, 14, 12, "GND", 13, 9, 10, 11, "5V"],
    "right": ["GND", 23, 22, 1, 3, 21, "GND", 19, 18, 5, 17, 16, 4, 0, 2, 15, 8, 7, 6],
}
BOARD_30 = {
    "left": ["EN", 36, 39, 34, 35, 32, 33, 25, 26, 27, 14, 12, 13, "GND", "5V"],
    "right": [23, 22, 1, 3, 21, 19, 18, 5, 17, 16, 4, 2, 15, "GND", "3V3"],
}

# What is printed on the board next to each pin (same order as the layouts above)
SILK_38 = {
    "left": ["3V3", "EN", "SVP", "SVN", "34", "35", "32", "33", "25", "26", "27", "14", "12", "GND", "13", "SD2", "SD3", "CMD", "5V"],
    "right": ["GND", "23", "22", "TX", "RX", "21", "GND", "19", "18", "5", "17", "16", "4", "0", "2", "15", "SD1", "SD0", "CLK"],
}
SILK_30 = {
    "left": ["EN", "VP", "VN", "D34", "D35", "D32", "D33", "D25", "D26", "D27", "D14", "D12", "D13", "GND", "VIN"],
    "right": ["D23", "D22", "TX0", "RX0", "D21", "D19", "D18", "D5", "TX2", "RX2", "D4", "D2", "D15", "GND", "3V3"],
}

CW = 6.9          # approx. width of one character at 12 px
CH, GAP = 20, 4   # chip height, gap between chips


def chip(x, y, text, cat, anchor_right):
    w = len(text) * CW + 12
    x0 = x - w if anchor_right else x
    return (f'<g class="pc pc-{cat}"><rect x="{x0:.1f}" y="{y - CH / 2:.1f}" width="{w:.1f}" height="{CH}" rx="4"/>'
            f'<text x="{x0 + w / 2:.1f}" y="{y + 4:.1f}">{escape(text)}</text></g>'), w


def label_row(pin, x, y, side, silk):
    """Chips for one pin, starting at the board edge x and going outwards:
    the label printed on the board, then the GPIO number, then what the pin can do."""
    out, right = [], side == "left"          # left side: chips grow to the left
    d = pin.get("cat")
    items = []
    if d:                                    # power / GND / EN: the printed label, in its colour
        items.append((d, silk))
    else:
        items.append(("silk", silk))
        items.append(("name", f'GPIO{pin["gpio"]}'))
        items += pin["tags"]
    ws = any(c == "ws" for c, _ in items)
    cur = x
    for cat, text in items:
        s, w = chip(cur, y, text, cat, right)
        out.append(s)
        cur = cur - w - GAP if right else cur + w + GAP
    cls = "prow" + (" prow-ws" if ws else "")
    cats = " ".join(sorted({c for c, _ in items}))
    return f'<g class="{cls}" data-cats="{cats}">' + "".join(out) + "</g>"


def leader(x1, x2, y):
    return f'<line class="pl" x1="{x1}" y1="{y}" x2="{x2}" y2="{y}"/>'


def board_30(ox, oy):
    """A plain drawing of a 30-pin DOIT DevKit V1 (top view, antenna up)."""
    w, h, pitch = 300, 640, 38.1
    p = [f'<rect x="{ox}" y="{oy}" width="{w}" height="{h}" rx="10" fill="#1f2a37"/>',
         f'<rect x="{ox + 45}" y="{oy - 4}" width="{w - 90}" height="270" rx="6" fill="#c9ced6"/>',
         f'<rect x="{ox + 58}" y="{oy + 70}" width="{w - 116}" height="180" rx="4" fill="#aeb4be"/>',
         f'<text class="pboard" x="{ox + w / 2}" y="{oy + 165}">ESP-WROOM-32</text>',
         f'<path d="M{ox + 60} {oy + 14} h20 v30 h20 v-30 h20 v30 h20 v-30 h20 v30 h20 v-30 h20 v30 h30" '
         f'fill="none" stroke="#8a919b" stroke-width="5"/>',
         f'<rect x="{ox + w / 2 - 34}" y="{oy + h - 26}" width="68" height="40" rx="5" fill="#b8bec7"/>',
         f'<circle cx="{ox + 58}" cy="{oy + h - 60}" r="13" fill="#d7dbe0"/><text class="pboard-s" x="{ox + 58}" y="{oy + h - 34}">EN</text>',
         f'<circle cx="{ox + w - 58}" cy="{oy + h - 60}" r="13" fill="#d7dbe0"/><text class="pboard-s" x="{ox + w - 58}" y="{oy + h - 34}">BOOT</text>',
         f'<circle cx="{ox + w / 2 + 50}" cy="{oy + h - 120}" r="6" fill="#4dabf7"/><text class="pboard-s" x="{ox + w / 2 + 50}" y="{oy + h - 100}">LED 2</text>']
    pins = []
    for i in range(15):
        y = oy + 52 + i * pitch
        pins += [(ox + 16, y), (ox + w - 16, y)]
        p.append(f'<circle cx="{ox + 16}" cy="{y}" r="9" fill="#d4a017" stroke="#7a5c00"/><circle cx="{ox + 16}" cy="{y}" r="4" fill="#1f2a37"/>')
        p.append(f'<circle cx="{ox + w - 16}" cy="{y}" r="9" fill="#d4a017" stroke="#7a5c00"/><circle cx="{ox + w - 16}" cy="{y}" r="4" fill="#1f2a37"/>')
    return "".join(p), w, h, [(ox + 16, oy + 52 + i * pitch) for i in range(15)], [(ox + w - 16, oy + 52 + i * pitch) for i in range(15)]


def build(kind):
    W, margin = 1320, 20
    if kind == "38":
        bw, bh = 378, 740
        ox, oy = (W - bw) / 2, 40
        src = open(os.path.join(root, "assets/pinout/esp32-38pin-board.svg"), encoding="utf-8").read()
        inner = re.search(r"<svg[^>]*>(.*)</svg>", src, re.S).group(1)
        inner = re.sub(r'id="', 'id="b38-', inner)
        board = f'<svg x="{ox}" y="{oy}" width="{bw}" height="{bh}" viewBox="0 0 378 740">{inner}</svg>'
        left = [(ox + 19, oy + 19 + i * 37.84) for i in range(19)]
        right = [(ox + 359, oy + 19 + i * 37.84) for i in range(19)]
        layout, silk = BOARD_38, SILK_38
    else:
        bw, bh = 300, 640
        ox, oy = (W - bw) / 2, 40
        board, bw, bh, left, right = board_30(ox, oy)
        layout, silk = BOARD_30, SILK_30
    H = oy + bh + 60
    rows = []
    for (x, y), key, sl in zip(left, layout["left"], silk["left"]):
        rows.append(leader(x, ox - 14, y))
        rows.append(label_row(PINS[key], ox - 14, y, "left", sl))
    for (x, y), key, sl in zip(right, layout["right"], silk["right"]):
        rows.append(leader(x, ox + bw + 14, y))
        rows.append(label_row(PINS[key], ox + bw + 14, y, "right", sl))
    title = "ESP32 DevKit, 38 pins (19 per side)" if kind == "38" else "ESP32 DevKit V1, 30 pins (15 per side)"
    return (f'<svg class="pinout" viewBox="0 0 {W} {H}" xmlns="http://www.w3.org/2000/svg" role="img" '
            f'aria-label="{title} pinout">'
            f'<text class="ptitle" x="{W / 2}" y="24">{title}: top view, antenna up, USB down</text>'
            f'{board}{"".join(rows)}</svg>\n')


os.makedirs(os.path.join(root, "_includes"), exist_ok=True)
for k in ("38", "30"):
    path = os.path.join(root, "_includes", f"pinout-{k}.svg")
    open(path, "w", encoding="utf-8").write(build(k))
    print("wrote", os.path.relpath(path, root))
