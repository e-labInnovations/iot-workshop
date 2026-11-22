# Raspberry Pi backup

Offline fallback: Mosquitto + one Node-RED (with Dashboard 2.0 preinstalled) per group.

```bash
docker compose build   # at home, with internet, once
docker compose up -d   # at the workshop
```

Group `gNN` editor: `http://<pi-ip>:18NN` (g01 → `:1801`). Broker: `mqtt://<pi-ip>:1883`, WebSocket `ws://<pi-ip>:9001`.

Full instructions: [../docs/backup-plan.md](../docs/backup-plan.md)
