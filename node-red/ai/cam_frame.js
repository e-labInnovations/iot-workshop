// Every JPEG the ESP32-CAM sends arrives here as a Buffer.
// Keep the newest one (for "Ask"), and pass at most 5 frames a second to the dashboard.
if (!Buffer.isBuffer(msg.payload)) return null;
flow.set("frame", msg.payload, "memory");   // memory only: never write camera frames to a database
const now = Date.now();
if (now - (context.get("sent") || 0) < 200) return null;
context.set("sent", now);
return { topic: "frame", payload: msg.payload.toString("base64") };
