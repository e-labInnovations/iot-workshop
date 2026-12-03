# Lab 15 code: TinyML gestures

[← All sketches](./) · [Lab 15 steps](../lab-guide.md#lab-15-teach-your-esp32-gestures-tinyml-45-min) · [Source: `firmware/lab15_tinyml_collect`](https://github.com/e-labInnovations/iot-workshop/blob/main/firmware/lab15_tinyml_collect/lab15_tinyml_collect.ino) · [TinyML Trainer](../../tinyml/) · [Next: ESP32-CAM demo →](ai-cam.md)

Lab 15 uses **two sketches**:

1. **`lab15_tinyml_collect`** (part 1): sends light readings to the [TinyML Trainer](../../tinyml/) page so you can record and train.
2. **`lab15_tinyml_model.ino`** (part 2): written **for you** by the trainer's *Download sketch* button. It contains your trained model as numbers and runs it on the ESP32, with no Wi-Fi.

**New ideas:** analog input, a light sensor, a sliding window of readings, features, and a small neural network written in plain C.

## How it's connected

<div class="ns-doc" data-story="lab15" data-snoop="0"></div>

For the background (what a model is, why features, how training works) read the [TinyML guide](../tinyml-guide.md). This page explains the code.

## Wiring: the light sensor

```
3V3 ──── LDR ────┬──── GPIO 34
                 │
               10 kΩ
                 │
GND ─────────────┘
```

An **LDR** (light-dependent resistor) has low resistance in bright light and high resistance in the dark. Together with the fixed 10 kΩ resistor it forms a **voltage divider**: the voltage at GPIO 34 depends on how the 3.3 V is shared between the two.

- Bright light → LDR resistance small → GPIO 34 close to 3.3 V → high reading.
- Dark (hand over it) → LDR resistance large → GPIO 34 close to 0 V → low reading.

Some ready-made LDR modules are wired the other way round and give *lower* numbers in bright light. That's fine: the model learns whatever your sensor does.

## Libraries

Authors, GitHub links and more examples: [Libraries and examples](libraries.md).

None, in both sketches. `analogRead`, `Serial`, `sqrt` and `exp` are built into the ESP32 Arduino core (the maths functions come from the standard C library it includes).

---

<!-- libs:start -->

### Libraries to install

Nothing to install from the Library Manager: this sketch uses only the ESP32 core itself.

The sketch the trainer generates (`lab15_tinyml_model.ino`) needs nothing extra either.

<!-- libs:end -->

## Part 1: `lab15_tinyml_collect`

### The whole sketch

```cpp
// Lab 15 (part 1): Stream the light sensor to the TinyML trainer
//
// Prints one light reading 20 times a second. Open the trainer page
// (utils.elabins.com/iot-workshop/tinyml/) in Chrome or Edge and press Connect.
// Close the Arduino Serial Monitor first: only one program can use the port.
//
// Wiring: LDR from 3V3 to GPIO 34, 10 kΩ from GPIO 34 to GND (see docs/hardware.md).

#define LDR_PIN 34

void setup() {
  Serial.begin(115200);
}

void loop() {
  Serial.println(analogRead(LDR_PIN));   // 0 (dark) to 4095 (bright)
  delay(50);                             // 20 readings per second
}
```

### Line by line

```cpp
// Lab 15 (part 1): Stream the light sensor to the TinyML trainer
// ...
```

The comment explains the plan. Note the warning: the USB port can be opened by **one program at a time**. If the Arduino Serial Monitor is open, the trainer page can't connect.

```cpp
#define LDR_PIN 34
```

The light sensor is on **GPIO 34**. Pins 34 to 39 on the ESP32 are **input-only** (they can't drive an LED), which makes them a good, safe choice for sensors. GPIO 34 is also on **ADC1**, the analog converter that keeps working while Wi-Fi is on (ADC2 pins don't).

```cpp
void setup() {
  Serial.begin(115200);
}
```

Only the serial link is needed. Analog pins need no `pinMode`.

```cpp
void loop() {
  Serial.println(analogRead(LDR_PIN));   // 0 (dark) to 4095 (bright)
```

`analogRead` measures the voltage on the pin with the ESP32's **12-bit ADC** (analog-to-digital converter). 12 bits means 2¹² = 4096 steps, so the result is a whole number from **0** (0 V) to **4095** (about 3.3 V). We print it as one number per line. The trainer page reads exactly that: one number per line.

```cpp
  delay(50);                             // 20 readings per second
}
```

Wait 50 ms, so the loop runs 1000 / 50 = **20 times a second**. The trainer assumes this rate: 20 readings = 1 second of data.

### On the Serial Monitor (115200 baud)

Before you connect the trainer, a quick check:

```
2310
2298
2305
640      ← hand over the sensor
622
```

Then **close the Serial Monitor** and press *Connect ESP32* on the trainer page.

---

## Part 2: the generated `lab15_tinyml_model.ino`

The trainer writes this file. The structure is always the same; only the gesture names and the numbers in the four weight arrays change with your training. Below is an **example** with three gestures (`idle`, `covered`, `waving`). Your file will have your own names and numbers, and the weight arrays here are **shortened example values**, not a real trained model.

### The whole sketch (example)

```cpp
// Lab 15 (part 2): your trained model, running on the ESP32
//
// Made by the TinyML trainer on 2026-12-03.
// Gestures: idle, covered, waving. The LED lights up for "waving".
// No Wi-Fi, no cloud: the ESP32 does the maths below by itself.

#define LDR_PIN 34
#define LED_PIN 2

const int N_IN = 4;     // average, spread, min, max of the last second
const int N_HID = 8;    // hidden neurons
const int N_OUT = 3;    // one output per gesture
const char* LABELS[N_OUT] = {"idle", "covered", "waving"};
const int LED_GESTURE = 2;

// ---- the trained model: just numbers ----
const float W1[N_HID][N_IN] = {
  {1.84210f, -0.51230f, 0.93120f, 0.40211f},
  ...                                          // 8 rows of 4 numbers (example)
};
const float BIAS1[N_HID] = {-0.31245f, 0.11872f, ...};      // 8 numbers
const float W2[N_OUT][N_HID] = {
  {0.72110f, -1.20431f, ...},
  ...                                          // 3 rows of 8 numbers
};
const float BIAS2[N_OUT] = {0.05123f, -0.21004f, 0.15881f};  // 3 numbers

float window[20];   // the last 20 light readings = 1 second
int count = 0;

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
}

void loop() {
  // 1. Collect: one reading every 50 ms, keep the last 20
  for (int i = 0; i < 19; i++) window[i] = window[i + 1];
  window[19] = analogRead(LDR_PIN) / 4095.0;
  count++;
  delay(50);
  if (count < 20 || count % 5 != 0) return;   // decide 4 times a second

  // 2. Features: the same 4 numbers the trainer used
  float mean = 0, mn = 1, mx = 0;
  for (int i = 0; i < 20; i++) {
    mean += window[i];
    if (window[i] < mn) mn = window[i];
    if (window[i] > mx) mx = window[i];
  }
  mean = mean / 20;
  float var = 0;
  for (int i = 0; i < 20; i++) var += (window[i] - mean) * (window[i] - mean);
  float in[N_IN] = {mean, sqrt(var / 20), mn, mx};

  // 3. Hidden layer: multiply, add, keep only positive values (ReLU)
  float hid[N_HID];
  for (int j = 0; j < N_HID; j++) {
    float s = BIAS1[j];
    for (int i = 0; i < N_IN; i++) s += W1[j][i] * in[i];
    hid[j] = s > 0 ? s : 0;
  }

  // 4. Output layer: one score per gesture, the highest wins
  float score[N_OUT];
  int best = 0;
  for (int k = 0; k < N_OUT; k++) {
    score[k] = BIAS2[k];
    for (int j = 0; j < N_HID; j++) score[k] += W2[k][j] * hid[j];
    if (score[k] > score[best]) best = k;
  }

  // 5. How sure is it? (softmax)
  float sum = 0;
  for (int k = 0; k < N_OUT; k++) sum += exp(score[k] - score[best]);

  Serial.print(LABELS[best]);
  Serial.print("  ");
  Serial.print(100.0 / sum, 0);
  Serial.println("%");
  digitalWrite(LED_PIN, best == LED_GESTURE ? HIGH : LOW);
}
```

### Line by line

#### Header and pins

```cpp
// Lab 15 (part 2): your trained model, running on the ESP32
// Made by the TinyML trainer on 2026-12-03.
// Gestures: idle, covered, waving. The LED lights up for "waving".
```

The trainer records the date, your gesture names and which gesture lights the LED.

```cpp
#define LDR_PIN 34
#define LED_PIN 2
```

Light sensor on GPIO 34 (as in part 1), on-board LED on GPIO 2 (as in Lab 1).

#### The shape of the network

```cpp
const int N_IN = 4;     // average, spread, min, max of the last second
const int N_HID = 8;    // hidden neurons
const int N_OUT = 3;    // one output per gesture
```

The network has **4 inputs**, **8 hidden neurons** and **one output per gesture**. `const int` is a named number that can't change; unlike `#define`, it has a type, and C++ allows it as an array size.

```cpp
const char* LABELS[N_OUT] = {"idle", "covered", "waving"};
```

An array of 3 texts: the gesture names, in the same order as the outputs. Output 0 means "idle", output 2 means "waving".

```cpp
const int LED_GESTURE = 2;
```

Which output turns the LED on: here 2 = `waving`. You chose this on the trainer page.

#### The trained model

```cpp
const float W1[N_HID][N_IN] = { ... };
const float BIAS1[N_HID] = { ... };
const float W2[N_OUT][N_HID] = { ... };
const float BIAS2[N_OUT] = { ... };
```

**This is the AI.** Everything the model learned is in these numbers:

- `W1`: a table with 8 rows (one per hidden neuron) and 4 columns (one per input). Row `j`, column `i` says how much input `i` matters to hidden neuron `j`.
- `BIAS1`: one extra number added to each hidden neuron.
- `W2`: 3 rows (one per gesture) and 8 columns (one per hidden neuron).
- `BIAS2`: one extra number per gesture.

Total: 8×4 + 8 + 3×8 + 3 = **67 numbers** for 3 gestures (76 for 4). The `f` after each number marks it as a `float`. During training the page also rescales the inputs; it folds that scaling into `W1` and `BIAS1` when exporting, so the sketch can use the raw 0 to 1 features directly.

They are named `BIAS1` / `BIAS2` and not `B1` / `B2` because Arduino already defines `B1` (binary 1) and the names would clash.

#### Memory for the readings

```cpp
float window[20];   // the last 20 light readings = 1 second
int count = 0;
```

`window` holds the **last 20 readings**, i.e. the last second. A single reading can't show "waving"; you need to see the light change over time. `count` counts how many readings we've taken so far. Global arrays start filled with zeros.

#### `setup()`

```cpp
void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
}
```

Serial Monitor at 115200, LED pin as output.

#### Step 1: collect

```cpp
  for (int i = 0; i < 19; i++) window[i] = window[i + 1];
```

A **sliding window**. Shift every reading one place to the left: `window[0]` gets `window[1]`, `window[1]` gets `window[2]`... up to `window[18]` gets `window[19]`. The oldest reading falls off the front and the last slot is free.

```cpp
  window[19] = analogRead(LDR_PIN) / 4095.0;
```

Put the newest reading in the last slot, divided by 4095 so it becomes a number between **0.0 and 1.0**. The trainer did the same, so the numbers match what the model was trained on. Writing `4095.0` (with `.0`) forces a decimal division; `4095` alone would do whole-number division and give only 0 or 1.

```cpp
  count++;
  delay(50);
```

One more reading taken; wait 50 ms to keep the 20-per-second rhythm of part 1.

```cpp
  if (count < 20 || count % 5 != 0) return;   // decide 4 times a second
```

Two reasons to skip the rest of `loop()` and just keep collecting:

- `count < 20`: the window isn't full yet (the first second after reset).
- `count % 5 != 0`: `%` is the remainder after dividing. `count % 5` is 0 only on every 5th reading. 5 readings × 50 ms = 250 ms, so the model makes a decision **4 times a second**, each time looking at the latest full second. The trainer made its training examples the same way (a 20-reading window, moved forward by 5).

`||` means "or".

#### Step 2: features

```cpp
  float mean = 0, mn = 1, mx = 0;
```

Three running values: the sum (later the average), the smallest so far (start at 1, the biggest possible) and the largest so far (start at 0, the smallest possible).

```cpp
  for (int i = 0; i < 20; i++) {
    mean += window[i];
    if (window[i] < mn) mn = window[i];
    if (window[i] > mx) mx = window[i];
  }
  mean = mean / 20;
```

One pass over the 20 readings: add them all up, and update the minimum and maximum. Dividing the sum by 20 gives the **average** brightness.

```cpp
  float var = 0;
  for (int i = 0; i < 20; i++) var += (window[i] - mean) * (window[i] - mean);
```

The **variance**: for each reading, how far it is from the average, squared (so negatives don't cancel positives), all added up. Steady light gives almost 0; waving gives a big number.

```cpp
  float in[N_IN] = {mean, sqrt(var / 20), mn, mx};
```

The 4 **features**, in the same order as in training:

| Feature | Formula | High when |
|---|---|---|
| average | `mean` | bright overall |
| spread (standard deviation) | `sqrt(var / 20)` | light jumps around (waving) |
| min | `mn` | even the darkest moment is bright |
| max | `mx` | the brightest moment is bright |

20 raw readings are now 4 meaningful numbers. This is **feature extraction**, and it's why such a tiny model is enough.

#### Step 3: hidden layer

```cpp
  float hid[N_HID];
  for (int j = 0; j < N_HID; j++) {
    float s = BIAS1[j];
    for (int i = 0; i < N_IN; i++) s += W1[j][i] * in[i];
    hid[j] = s > 0 ? s : 0;
  }
```

For each of the 8 hidden neurons (`j`):

1. start with its bias, `BIAS1[j]`,
2. add each input times its weight: `s = BIAS1[j] + W1[j][0]×in[0] + W1[j][1]×in[1] + W1[j][2]×in[2] + W1[j][3]×in[3]`,
3. **ReLU**: keep `s` if it's positive, otherwise use 0. `a ? b : c` means "if `a` then `b` else `c`".

The loop inside a loop is a **matrix multiplication**, the core operation of every neural network, big or tiny. ReLU is what lets the network learn shapes more complex than a straight line.

#### Step 4: output layer

```cpp
  float score[N_OUT];
  int best = 0;
  for (int k = 0; k < N_OUT; k++) {
    score[k] = BIAS2[k];
    for (int j = 0; j < N_HID; j++) score[k] += W2[k][j] * hid[j];
    if (score[k] > score[best]) best = k;
  }
```

The same multiply-and-add again, from the 8 hidden values to one **score** per gesture (no ReLU here). While going through them, `best` remembers which gesture has the highest score so far. At the end, `best` is the winner. Picking the index of the biggest value is called **argmax**.

#### Step 5: how sure is it? (softmax)

```cpp
  float sum = 0;
  for (int k = 0; k < N_OUT; k++) sum += exp(score[k] - score[best]);
```

Scores can be any numbers, like 4.1, 0.3, -2.0. **Softmax** turns them into percentages: each gesture's share is `exp(score)` divided by the sum of `exp` of all scores. `exp(x)` is eˣ (e ≈ 2.718).

Two tricks:

- **Subtract the best score first.** `exp` of a big number like 90 is too large for a `float`. Subtracting `score[best]` from every score makes the biggest one 0 (and `exp(0) = 1`) and the others negative, so nothing overflows. The percentages come out exactly the same.
- **The winner's percentage is `100 / sum`.** The winner's part is `exp(0) = 1`, so its share is `1 / sum`. Times 100 gives percent.

```cpp
  Serial.print(LABELS[best]);
  Serial.print("  ");
  Serial.print(100.0 / sum, 0);
  Serial.println("%");
```

Print the winning gesture's name and how sure the model is, for example `waving  97%`. The `0` in `Serial.print(100.0 / sum, 0)` means "0 decimal places".

```cpp
  digitalWrite(LED_PIN, best == LED_GESTURE ? HIGH : LOW);
}
```

LED on if the winner is your chosen gesture, off otherwise.

All of steps 2 to 5 take well under a millisecond on the ESP32. No Wi-Fi, no internet: the chip decides by itself.

### On the Serial Monitor (115200 baud)

Four lines a second:

```
idle  99%
idle  98%
covered  95%
waving  91%
waving  97%
```

## Try this

- Unplug the Wi-Fi router (or never connect): it still works. That's TinyML.
- Open the downloaded sketch and count the numbers in `W1`, `BIAS1`, `W2`, `BIAS2`. That's the whole model.
- Change `count % 5` to `count % 2`: it decides 10 times a second. Does it get jumpier?
- Retrain with a fourth gesture (a phone torch) and download again: `N_OUT` becomes 4 and the arrays grow.

## If it doesn't work

| What you see | Why |
|---|---|
| Trainer page: "Failed to open serial port" | The Arduino Serial Monitor (or another tab) still has the port: close it. |
| Part 1 always prints 0 | LDR not on GPIO 34, or the 10 kΩ resistor is wired to 3V3 instead of GND. |
| Part 1 always prints 4095 | LDR and resistor swapped, or the module is powered from 5 V. Use 3V3. |
| Upload of part 2 fails | The trainer tab still holds the port: close or refresh it. |
| Part 2 runs but always says the same gesture | The light in the room changed since training, or a different sensor. Record a few new examples, retrain, download again. |
