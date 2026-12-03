# Lab 1 code: Blink

[← All sketches](./) · [Lab 1 steps](../lab-guide.md#lab-1-blink-20-min) · [Source: `firmware/lab01_blink`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab01_blink/lab01_blink.ino) · [Next: Lab 2 →](lab02.md)

**What it does:** turns the blue on-board LED on for half a second, off for half a second, forever, and says so on the Serial Monitor.

**New ideas:** `setup()` and `loop()`, output pins, `delay()`, the Serial Monitor.

## How it's connected

<div class="ns-doc" data-story="lab01" data-snoop="0"></div>

## Libraries

None. `pinMode`, `digitalWrite`, `delay` and `Serial` are built into the ESP32 Arduino core, so this sketch needs no `#include`.

Arduino's classic version is **File → Examples → 01.Basics → Blink**. For *ESP32 Dev Module* add `#define LED_BUILTIN 2` at its top: this board definition doesn't name its LED, so it won't compile without it. More examples to try: [Libraries and examples](libraries.md).

<!-- libs:start -->

### Libraries to install

Nothing to install from the Library Manager: this sketch uses only the ESP32 core itself.

<!-- libs:end -->

## The whole sketch

```cpp
// Lab 1: Blink the on-board LED

#define LED_PIN 2

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
}

void loop() {
  digitalWrite(LED_PIN, HIGH);
  Serial.println("LED ON");
  delay(500);

  digitalWrite(LED_PIN, LOW);
  Serial.println("LED OFF");
  delay(500);
}
```

## Line by line

### Settings

```cpp
// Lab 1: Blink the on-board LED
```

A comment. Anything after `//` is ignored by the compiler.

```cpp
#define LED_PIN 2
```

Gives the name `LED_PIN` to the number 2. On most ESP32 DevKit boards the blue LED is wired to **GPIO 2** (see the [ESP32 pinout](../pinout.md)). Using a name instead of writing `2` everywhere means: if your board's LED is on another pin, you change one line.

### `setup()`: runs once

```cpp
void setup() {
```

Starts the `setup` function. `void` means it returns nothing. The ESP32 runs it once after power-on or after you press **EN** (reset).

```cpp
  Serial.begin(115200);
```

Starts the serial link over USB at **115200 baud** (bits per second). This is how the board "talks" to the Serial Monitor on your laptop. The Serial Monitor must be set to 115200 too, or you see random symbols.

```cpp
  pinMode(LED_PIN, OUTPUT);
```

Every GPIO pin can be an input (read a button) or an output (drive an LED). Here we make GPIO 2 an **output**. Without this line, `digitalWrite` would not light the LED.

```cpp
}
```

End of `setup()`.

### `loop()`: runs forever

```cpp
void loop() {
  digitalWrite(LED_PIN, HIGH);
```

`HIGH` puts 3.3 V on GPIO 2. Current flows through the LED: it lights up.

```cpp
  Serial.println("LED ON");
```

Sends the text `LED ON` plus a new line to the Serial Monitor. Handy to check the code is running even if you can't see the LED.

```cpp
  delay(500);
```

Waits 500 milliseconds (half a second). During a `delay` the board does nothing else.

```cpp
  digitalWrite(LED_PIN, LOW);
  Serial.println("LED OFF");
  delay(500);
}
```

The same three steps in reverse: `LOW` puts 0 V on the pin so the LED goes off, print `LED OFF`, wait half a second. Then `loop()` ends and the ESP32 immediately starts it again from the top.

One full blink = 500 + 500 = 1000 ms, so the LED blinks **once per second**.

## On the Serial Monitor (115200 baud)

```
LED ON
LED OFF
LED ON
LED OFF
...
```

## Try this

- Change both `delay(500)` to `delay(100)`: fast blink. To `delay(2000)`: slow.
- Make a heartbeat: ON 100 ms, OFF 100 ms, ON 100 ms, OFF 700 ms.
- Remove the `pinMode` line and upload. What happens? (The LED stays off or very dim: the pin is not an output.)

## If it doesn't work

| What you see | Why |
|---|---|
| Upload fails, "port not found" | Charge-only USB cable, or the CP210x/CH340 driver is missing. |
| Serial Monitor shows garbage like `⸮⸮⸮` | Baud rate is not 115200. |
| Text prints but no LED | Your board's LED is on another pin, or the board has no user LED. Try `#define LED_PIN 5`. |
