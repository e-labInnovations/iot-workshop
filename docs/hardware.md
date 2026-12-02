# Hardware: kit, wiring and pins

## Kit per group

| Qty | Part | Notes | Approx. price (INR) |
|---|---|---|---|
| 1 | ESP32 DevKit V1 (ESP32-WROOM-32, 30 or 38 pin) | Any classic ESP32 dev board works | 350 to 450 |
| 1 | **Data** USB cable (micro-USB or USB-C to match the board) | Charge-only cables are the #1 cause of "no port" | 60 to 100 |
| 1 | DHT11 module (3-pin, with pull-up) | DHT22 also works: set `DHT_TYPE DHT22` | 60 to 120 |
| 1 | LDR (photoresistor) + 10 kΩ resistor | Or an LDR module with an analog output (AO) | 10 to 40 |
| 1 | Push button (tactile switch) | | 5 |
| 1 | LED + 220 Ω resistor | Optional: the on-board LED (GPIO 2) is used by default | 5 |
| 1 | 830-point breadboard | ESP32 is wide: it fits a full-size breadboard with one free row on each side | 80 to 120 |
| 20 | Jumper wires (male-male) | | 40 |
| 0 to 1 | 1-channel relay module (optional, for the challenge) | Many are 5 V and active-LOW: see the note below | 50 to 80 |

**Instructor extras:** 2.4 GHz router + 4G hotspot/dongle, Raspberry Pi 4/5 (backup), 3 spare ESP32 boards, 5 spare data cables, 3 spare DHT11s, USB stick with drivers + Arduino IDE installers, 3 power strips, projector adapter.

## Pin map (used by all sketches)

Full diagram of every pin, for 38-pin and 30-pin boards: **[ESP32 pinout](pinout.md)**.

| Part | ESP32 pin | Why this pin |
|---|---|---|
| DHT11 data | **GPIO 4** | Plain digital I/O |
| LDR (analog) | **GPIO 34** | ADC1 pin (ADC2 pins stop working when Wi-Fi is on); input-only, which is fine here |
| Button | **GPIO 19** to GND | Uses the internal pull-up: reads LOW when pressed |
| LED / relay | **GPIO 2** | On-board blue LED; an external LED or relay can go on the same pin |

## Wiring

| From | To |
|---|---|
| DHT11 **VCC** (+) | ESP32 **3V3** |
| DHT11 **GND** (-) | ESP32 **GND** |
| DHT11 **DATA** (S/OUT) | ESP32 **GPIO 4** |
| LDR leg 1 | ESP32 **3V3** |
| LDR leg 2 | ESP32 **GPIO 34** *and* one end of the 10 kΩ resistor |
| 10 kΩ other end | ESP32 **GND** |
| Button leg 1 | ESP32 **GPIO 19** |
| Button leg 2 (diagonally opposite) | ESP32 **GND** |
| (optional) LED long leg | ESP32 **GPIO 2** through 220 Ω; short leg to **GND** |

```
Light sensor = voltage divider

   3V3 ──[ LDR ]──┬──[ 10kΩ ]── GND
                  │
               GPIO 34

More light → lower LDR resistance → higher voltage → higher reading.
```

Pin positions differ between board versions: always follow the **printed labels** on your board, not the drawing's positions.

### Common mistakes

- **5 V into a GPIO.** ESP32 pins are **3.3 V only**. Power the DHT11 from 3V3.
- **LDR on an ADC2 pin** (GPIO 0, 2, 4, 12 to 15, 25 to 27). It reads fine until Wi-Fi starts, then returns garbage. Use GPIO 32 to 39.
- **Boot problems.** Don't connect anything that pulls GPIO 0, 2, 12 or 15 at power-up. If the board won't boot or upload with your circuit attached, unplug the wires on those pins and try again.
- **Relay modules.** Many cheap modules need 5 V on VCC (use VIN) and switch ON when the input is **LOW**. Invert the logic in `setLed()` if your relay works "backwards". Never switch mains voltage in the workshop.
