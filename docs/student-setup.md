# Before the workshop: group setup

Do this **as a group, at home or in the lab, before the deadline your instructor gives you**. It takes about 45 minutes. On workshop day we start building straight away, so a group that skips this will spend the morning catching up.

One person can do the cloud parts (Steps 2 to 4) for the whole group. Everyone who will program the ESP32 should do Step 1 on their own laptop.

You need: a laptop (Windows, macOS or Linux), an email or Google account, and internet. **No credit card. No GitHub account needed.**

Your instructor gives you a **group id** like `g05`. Use it wherever you see `<group>`.

---

## Step 1: Arduino IDE + ESP32 (each programmer)

1. Install **Arduino IDE 2** from [arduino.cc/en/software](https://www.arduino.cc/en/software).
2. Open **Tools → Board → Boards Manager**, search **esp32**, and install **esp32 by Espressif Systems**.
3. Open **Tools → Manage Libraries** and install:
   - **PubSubClient** by Nick O'Leary
   - **DHT sensor library** by Adafruit (click **Install all** when it asks about *Adafruit Unified Sensor*)
4. USB driver. Most ESP32 boards use one of these chips (it's printed near the USB socket):
   - **CP2102**: [Silicon Labs CP210x driver](https://www.silabs.com/developers/usb-to-uart-bridge-vcp-drivers)
   - **CH340/CH9102**: [WCH CH34x driver](https://www.wch-ic.com/downloads/CH341SER_EXE.html)
   - macOS and Linux usually need nothing.
5. Download this workshop's code: green **Code → Download ZIP** on the GitHub repo, then unzip it.

**Check:** if you have a board, open `firmware/lab1_hello_esp32`, select **Tools → Board → esp32 → ESP32 Dev Module** and the right **Port**, and click Upload. The blue LED should blink. No board yet? Clicking **Verify** (✓) with no errors is enough.

---

## Step 2: EMQX Serverless MQTT broker (one per group)

You use this broker in the last lab (Lab 7), when you secure your device. Set it up now anyway: on the day there is no time.

1. Sign up at [emqx.com](https://www.emqx.com/en/cloud) and open the **Cloud Console**.
2. **New Deployment → Serverless**. Pick the region closest to you, name it `iot-<group>`, and deploy. It's ready in about a minute.
3. Open the deployment's **Overview** and note:
   - **Address**, like `abc12345.ala.asia-southeast1.emqxsl.com`
   - **MQTT over TLS port: 8883** (Serverless is TLS only; port 1883 does not exist here)
4. Go to **Access Control → Authentication → Add** and create **two** users:

   | Username | Password | Used by |
   |---|---|---|
   | `esp32` | (make one up) | your ESP32 |
   | `nodered` | (make another) | your Node-RED |

5. **Test it:** open **Online Test** in the console (or the [MQTTX web client](https://mqttx.app/web-client) with host `wss://<address>:8084/mqtt`). Connect as `nodered`, subscribe to `ws/<group>/#`, then publish `hello` to `ws/<group>/test`. You should see your own message arrive.

Leave the **spend limit at 0**. Then you can never be charged; the deployment just pauses if the free quota (1 million connection-minutes and 1 GB per month) runs out.

---

## Step 3: Database for Node-RED (one per group, pick one)

Node-RED stores your flows here so they survive restarts. Choose **one**:

**Option A, Neon (Postgres)**
1. Sign up at [neon.tech](https://neon.tech) (Google login works).
2. Create a project (any name). On the dashboard click **Connect** and copy the full **connection string**. It starts with `postgresql://` and ends with `sslmode=require`.

**Option B, Turso (libSQL)**
1. Sign up at [turso.tech](https://turso.tech).
2. **Create Database**, then copy its URL (`libsql://...turso.io`).
3. **Create Token** with **write** access. Copy it now: it's shown **only once**.

---

## Step 4: Your own Node-RED on Render (one per group)

Follow the guide: **[Run Node-RED 24/7 for free on Render with Turso or Neon](https://elabins.com/blog/run-node-red-247-for-free-on-render-with-turso-or-neon)**

Short version:

1. Sign up at [render.com](https://render.com) (email or Google).
2. Click this button: [Deploy to Render](https://render.com/deploy?repo=https://github.com/e-labInnovations/ashad-red)
3. Fill in the form:

   | Field | Value |
   |---|---|
   | `DATABASE_URL` | Neon connection string (Option A), **or leave empty** |
   | `TURSO_DATABASE_URL` / `TURSO_AUTH_TOKEN` | Turso URL and token (Option B), **or leave empty** |
   | `NODE_RED_USERNAME` | a username for your group |
   | `NODE_RED_PASSWORD` | a **strong** password. Your editor is on the public internet |

4. **Deploy Blueprint.** After 1 to 2 minutes the log shows *Your service is live*.
5. Open `https://<your-app>.onrender.com`, click **Open the flow editor** and log in.
6. In the editor menu (☰) go to **Manage palette → Install**, search **@flowfuse/node-red-dashboard** and install it.

You use this Node-RED from Lab 4 onwards: first the ESP32 sends its readings to it over HTTP, later over MQTT.

**Check:** you can log in to your Node-RED editor and the dashboard nodes (blue, "dashboard 2") appear in the left palette.

Good to know:
- The first visit after a long idle time can take up to a minute while Render wakes the service. The built-in keep-alive normally prevents this.
- Values saved with `flow.set()`/`global.set()` are lost when Render restarts. Your flows are safe.
- Don't store personal passwords in Node-RED. Credentials are kept unencrypted in your database.

---

## Step 5: Submit your details

Send your instructor (form link from the instructor):

- Group id and member names
- Node-RED URL (`https://<your-app>.onrender.com`). **Not the password.**
- EMQX deployment address
- "Test message seen in EMQX": yes / no
- Any step that failed, with a screenshot

## Bring on the day

- Laptops (charged) + chargers. At least 2 per group.
- Steps 1 to 4 done and **all passwords written down** (EMQX users, Node-RED login), plus your Node-RED address (`https://<your-app>.onrender.com`): the ESP32 needs it in Lab 4.
- A phone, to open your dashboard.
