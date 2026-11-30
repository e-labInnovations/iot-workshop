<template>
  <div class="cam">
    <div class="view">
      <img v-if="frame" ref="img" :src="frame" alt="ESP32-CAM" @load="onFrame" />
      <canvas ref="cv" class="boxes"></canvas>
      <div v-if="!frame" class="wait">Waiting for the ESP32-CAM…</div>
    </div>
    <div class="row">
      <label><input type="checkbox" v-model="detectOn" /> Find objects (runs in this browser)</label>
      <span class="status">{{ status }}</span>
    </div>
    <form class="ask" @submit.prevent="ask">
      <input v-model="question" maxlength="300" placeholder="Ask about the picture… e.g. How many people? Is the door open?" />
      <button type="submit" :disabled="busy">{{ busy ? 'Looking…' : 'Ask' }}</button>
    </form>
    <div v-if="answer" class="answer">{{ answer }}</div>
  </div>
</template>

<script>
// Two kinds of AI on one card:
//  - "Find objects": a TensorFlow.js model (COCO-SSD, 80 everyday objects) downloaded once and run
//    by THIS browser on every frame. Nothing leaves your laptop.
//  - "Ask": sends the latest frame to a vision model in the cloud (Groq) through Node-RED.
// (Dashboard templates must contain only "export default {...}", so helpers live in methods.)
export default {
  data() {
    return { frame: '', detectOn: false, ready: false, detecting: false, status: '', question: 'What do you see?', answer: '', busy: false, frames: 0, t0: Date.now() }
  },
  watch: {
    msg(m) {
      if (!m) return
      if (m.topic === 'frame') {
        this.frame = 'data:image/jpeg;base64,' + m.payload
        this.frames++
        this.$nextTick(() => { const i = this.$refs.img; if (i && i.complete) this.onFrame() })
      }
      if (m.topic === 'answer') { this.answer = m.payload; this.busy = false }
    },
    async detectOn(on) {
      if (!on) { this.clear(); this.status = ''; return }
      if (this.ready) return
      try {
        this.status = 'downloading the model (once, ~5 MB)…'
        await this.load('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js')
        await this.load('https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js')
        // kept outside Vue's reactive data: Vue's proxies break TensorFlow's model object
        window.__iotwsCoco = window.__iotwsCoco || await window.cocoSsd.load({ base: 'lite_mobilenet_v2' })
        this.ready = true
        this.status = 'model ready'
      } catch (e) { this.status = 'could not load the model (no internet?)'; this.detectOn = false }
    },
  },
  methods: {
    load(src) {
      return new Promise((ok, fail) => {
        if (document.querySelector(`script[src="${src}"]`)) return ok()
        const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = fail; document.head.appendChild(s)
      })
    },
    clear() { const c = this.$refs.cv; if (c) c.getContext('2d').clearRect(0, 0, c.width, c.height) },
    async onFrame() {
      if (!this.detectOn || !this.ready || this.detecting) return
      this.detecting = true
      const img = this.$refs.img, c = this.$refs.cv
      try {
        const t = performance.now()
        const found = await window.__iotwsCoco.detect(img, 10, 0.5)
        c.width = img.clientWidth; c.height = img.clientHeight
        const k = img.clientWidth / img.naturalWidth, g = c.getContext('2d')
        g.lineWidth = 3; g.font = '600 15px sans-serif'
        for (const f of found) {
          const [x, y, w, h] = f.bbox.map((v) => v * k)
          g.strokeStyle = '#f2b705'; g.strokeRect(x, y, w, h)
          const label = `${f.class} ${Math.round(f.score * 100)}%`
          const ly = y >= 20 ? y - 20 : y   // label above the box, or inside it at the top edge
          g.fillStyle = '#f2b705'; g.fillRect(x, ly, g.measureText(label).width + 10, 20)
          g.fillStyle = '#14213d'; g.fillText(label, x + 5, ly + 15)
        }
        this.status = `${found.length} object(s), ${Math.round(performance.now() - t)} ms on this laptop`
      } catch (e) { /* frame changed mid-detection: skip it */ }
      this.detecting = false
    },
    ask() {
      if (!this.question.trim() || this.busy) return
      this.busy = true; this.answer = ''
      this.send({ topic: 'ask', payload: this.question.trim() })
      setTimeout(() => { this.busy = false }, 30000)
    },
  },
}
</script>

<style scoped>
.cam { display: flex; flex-direction: column; gap: 8px; width: 100%; }
.view { position: relative; background: #0f172a; border-radius: 8px; min-height: 200px; overflow: hidden; }
.view img { display: block; width: 100%; height: auto; }
.boxes { position: absolute; left: 0; top: 0; pointer-events: none; }
.wait { color: #94a3b8; padding: 80px 16px; text-align: center; }
.row { display: flex; justify-content: space-between; gap: 8px; flex-wrap: wrap; font-size: 14px; }
.status { color: #64748b; }
.ask { display: flex; gap: 8px; }
.ask input { flex: 1; padding: 10px 12px; border: 1px solid #cbd5e1; border-radius: 8px; font: inherit; }
.ask button { padding: 10px 16px; border: 0; border-radius: 8px; background: #0f766e; color: #fff; font-weight: 600; cursor: pointer; }
.ask button:disabled { opacity: .6; }
.answer { background: #f0fdfa; border: 1px solid #99f6e4; border-radius: 8px; padding: 10px 12px; line-height: 1.4; }
</style>
