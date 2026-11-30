# TinyML gestures: instructor guide

For the instructors. You don't need any machine learning background: this page explains what Lab 14 does, how to rehearse it at home in about 30 minutes, and how to teach it.

## 1. The idea in five sentences

1. A **model** is a function with lots of adjustable numbers (called **weights**). Data goes in, a decision comes out.
2. **Training** means showing it examples with the right answers and nudging the weights, many times, until its answers match. This needs a computer: here, the browser does it in a few seconds.
3. After training, the weights are fixed. Using the model (**inference**) is just multiplying and adding them with new data.
4. Multiplying and adding is easy for a microcontroller. So we copy the weights into an Arduino sketch, and the **ESP32 makes the decisions itself**: no Wi-Fi, no cloud, in well under a millisecond.
5. That's **TinyML**: train big, run tiny. Smartwatches detecting a fall, earbuds hearing "Hey Siri", and factory sensors spotting a bad vibration all work this way.

## 2. What Lab 14 does

The light sensor (LDR on GPIO 34) becomes a gesture sensor. The ESP32 learns to tell apart, for example:

| Gesture | What the light does |
|---|---|
| idle | steady, room level |
| covered | steady, very low |
| waving | jumps up and down quickly |
| torch | steady, very high |

Why this needs a model and not an `if`: "covered" and "torch" are easy thresholds, but **"waving" isn't one level**. It's a pattern over time. You could hand-write rules for it, but then every new gesture means new rules. With a model, students just record examples and train again.

## 3. The pipeline, step by step

```
ESP32 (collect sketch)          Browser (TinyML Trainer)                     ESP32 (generated sketch)
light, 20 times a second  ──►  window of 1 s ─► 4 features ─► train model ─► weights in C ─► same features ─► model ─► LED
        over USB                (20 readings)                                                (on the chip, offline)
```

**1. Collect.** `firmware/lab14_tinyml_collect` prints `analogRead(34)` every 50 ms (20 per second). The trainer page reads it over USB using **Web Serial**, a Chrome/Edge feature that lets a web page open a serial port.

**2. Window.** A single reading can't show "waving", so the page always looks at the **last 1 second** (20 readings). Every 250 ms it takes a new window, so a 3-second recording gives about 12 examples.

**3. Features.** Each window is boiled down to **4 numbers**, each scaled 0 to 1:

| Feature | Meaning | Waving looks like |
|---|---|---|
| average | overall brightness | medium |
| spread (standard deviation) | how much it jumps around | **high** |
| min | darkest moment | low |
| max | brightest moment | medium |

This step is called **feature extraction**. It's the main trick that makes a tiny model enough.

**4. Label.** When a student presses *Record 3 s* under "waving", every window in those 3 seconds is saved with the label "waving". That's a **labelled dataset**.

**5. Train.** The model is a small **neural network**:

```
4 inputs ──► 8 hidden neurons (ReLU) ──► 1 output per gesture (softmax)
```

- Each hidden neuron computes `weight × input` for the 4 inputs, adds them up plus a **bias**, and keeps the result only if it's positive (**ReLU**).
- Each output does the same with the 8 hidden values. The biggest output wins; **softmax** turns the outputs into percentages ("waving 97 %").
- Training runs 300 rounds (**epochs**) over all examples, adjusting the weights to reduce the **loss** (how wrong it is). The page draws the loss going down.
- 20 % of the examples are kept aside and never trained on. **Test accuracy** is measured on those: it tells you whether the model really learned, or just memorised.

Total size: 4×8 + 8 + 8×4 + 4 = **76 numbers** for 4 gestures, about 300 bytes.

**6. Export.** *Download sketch* writes `lab14_tinyml_model.ino` with the weights as C arrays (`W1`, `BIAS1`, `W2`, `BIAS2`) and the same feature code. The page also folds its input scaling into the first layer, so the sketch stays simple.

**7. Run on the chip.** The generated `loop()` does exactly what the page did: keep 20 readings, compute the 4 features, multiply through the two layers, pick the biggest output, print it and set the LED. We checked that the ESP32's numbers match the browser's to 4 decimal places.

## 4. Rehearse at home (about 30 minutes)

You need: an ESP32, an LDR, a 10 kΩ resistor, 3 jumpers, a laptop with **Chrome or Edge**, a phone torch.

1. **Wire**: 3V3 → LDR → GPIO 34, and GPIO 34 → 10 kΩ → GND.
2. **Flash** `firmware/lab14_tinyml_collect`. Open the Serial Monitor for a moment: numbers should scroll and drop when you cover the LDR. **Close the Serial Monitor.**
3. Open <https://utils.elabins.com/iot-workshop/tinyml/>, press **Connect ESP32**, pick the port (CP210x / CH340 / "USB Serial"). The chart should move with your hand.
   - No board handy? *No board? Use a simulated sensor* runs the whole page with fake data. Good for a first look.
4. **Record.** For each gesture, press *Record 3 s* and do it for the whole 3 seconds. Do 3 recordings per gesture, varying it a little each time (closer, further, faster, slower). Get 30+ examples each.
5. **Train.** Test accuracy should be 90 % or more. If one gesture is weak, record more of it and train again.
6. **Try it** in the browser: the bars should follow your hand.
7. Choose *LED lights up for: waving*, **Download sketch**, open it in the Arduino IDE, upload, Serial Monitor at 115200. You'll see `waving  98%` and the LED lights when you wave.
8. Turn off the router or your phone's hotspot. It still works: that's the point to make on stage.

## 5. Teaching it (45 minutes)

| Min | What | Say |
|---|---|---|
| 0 | Slide "AI can run in three places" | "Lab 13 used a huge AI in the cloud. Now we put a tiny one inside the chip." |
| 3 | Slide "TinyML: train here, run there" | Walk through collect → label → features → train → deploy. Ask: "How would you write an `if` for waving?" Let them struggle for a moment. |
| 8 | Live demo on the projector | Record 2 gestures quickly, train, show the bars. Takes 2 minutes. |
| 10 | Groups do Lab 14 | Walk around. Most problems are the Serial Monitor still being open, or the wrong browser. |
| 35 | Back on the projector | One group shows their model working with Wi-Fi off. Open the generated sketch and point at the weights: "This is the whole AI. 76 numbers." |
| 40 | Wrap-up | Where it's used for real (watches, earbuds, machines). Day 2 idea: train their own gestures for their project. |

**Good questions to ask the room:**

- "Why does it need a whole second of readings, not just one?" (Waving is a pattern over time.)
- "What happens if we train in this room and use it outside?" (Different light: it gets confused. Train where you'll use it.)
- "Why keep 20 % aside?" (To test on examples it has never seen, like an exam with new questions.)
- "Is this really AI?" (Yes: it learned from examples instead of us writing rules. It's the same kind of model as big AI, just tiny.)

## 6. Tips that matter

- **Train in the venue.** The model learns absolute light levels. A model trained at home will misjudge the workshop room's lighting. Do your projector demo in the room.
- **Vary the examples.** If every "waving" example is the same speed and distance, the model only knows that one version. Variety beats quantity.
- **Keep gestures distinct.** "Slow wave" vs "fast wave" is hard for 4 features; "covered" vs "waving" vs "torch" is easy. Start easy.
- **Examples are saved in the browser.** A refresh doesn't lose them. *Clear all examples* starts over.
- **LDR modules vary.** Some modules output *lower* values in brighter light. It doesn't matter: the model learns whatever the sensor does.
- **Only one program can use the port.** The Arduino Serial Monitor, the trainer page and a running upload all compete for it.

## 7. Troubleshooting

| Problem | Fix |
|---|---|
| *Connect* is greyed out | Not Chrome or Edge, or a phone. Use a laptop with Chrome/Edge. |
| "Failed to open serial port" | Close the Arduino Serial Monitor (or another tab using the port), then try again. |
| No port in the list | Charge-only USB cable, or the CP210x/CH340 driver is missing (same as Lab 1). |
| Chart is flat at the bottom | LDR not on GPIO 34, or the resistor missing. Check with the Serial Monitor. |
| Chart is flat at the top | LDR and resistor swapped, or the module powered from 5 V. Use 3V3. |
| Accuracy below 90 % | Two gestures look alike to the sensor. Record more varied examples, or pick more different gestures. |
| Works in the browser, wrong on the ESP32 | The room's light changed since training, or a different board/sensor. Record a few new examples and retrain. |
| Upload fails after downloading the sketch | The trainer page still holds the port: close the tab or refresh it, then upload. |

## 8. How this compares with the "real" tools

What we do is the same workflow professionals use, simplified so it fits in 45 minutes with no accounts:

| | Our trainer | Edge Impulse | TensorFlow Lite Micro |
|---|---|---|---|
| Where you train | the browser, in seconds | a website (account needed) | Python + TensorFlow on a PC |
| Data | 1 light sensor | microphones, motion sensors, cameras | anything |
| Model on the chip | ~80 numbers in plain C | generated library | a `.tflite` model + runtime |
| ESP32 support | any ESP32 | yes | **built into ESP32 core 3.x** (`TFLiteMicro` library, `hello_world` example) |
| Good for | understanding the idea | real projects with sound or motion | full control, bigger models |

If students want to go further after the workshop: an MPU6050 motion sensor plus Edge Impulse is the classic next step (gesture or activity recognition), or the `TFLiteMicro` → `hello_world` example in the Arduino IDE (File → Examples) to see a real TensorFlow model running on the ESP32.

## 9. Words you'll hear

| Word | Plain meaning |
|---|---|
| Model | A function with adjustable numbers that turns inputs into a decision |
| Weights, biases | The adjustable numbers |
| Training | Adjusting the weights using examples with known answers |
| Inference | Using the trained model on new data |
| Feature | A number computed from raw data that makes the pattern easier to see |
| Label / class | The right answer for an example ("waving") |
| Epoch | One pass over all training examples |
| Loss | How wrong the model is; training pushes it down |
| Accuracy | Share of examples it gets right |
| Overfitting | Memorising the training examples instead of learning the pattern: high training accuracy, low test accuracy |
| Neural network | Layers of simple "multiply, add, keep if positive" units |
| ReLU | "Keep the value if positive, otherwise 0" |
| Softmax | Turns the outputs into percentages that add up to 100 |
| TinyML | Machine learning running on microcontrollers |
