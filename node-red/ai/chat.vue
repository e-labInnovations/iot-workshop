<template>
  <div class="ai-chat">
    <div class="log" ref="log">
      <div v-for="(m, i) in items" :key="i" :class="['bubble', m.role]">{{ m.text }}</div>
      <div v-if="busy" class="bubble assistant thinking">thinking…</div>
    </div>
    <form class="ask" @submit.prevent="ask">
      <input v-model="text" maxlength="500" placeholder="Ask your device… e.g. Is it hot in here? Turn on the light." />
      <button type="submit" :disabled="!text.trim()">Send</button>
    </form>
    <div class="chips">
      <button v-for="q in examples" :key="q" type="button" @click="text = q; ask()">{{ q }}</button>
    </div>
  </div>
</template>

<script>
export default {
  data() {
    return {
      items: [{ role: 'assistant', text: "Hi! I can read my sensors and switch my LED. Ask me anything." }],
      text: '',
      busy: false,
      examples: ['How is the room?', 'Turn on the light', 'Is it dark here?', 'Switch everything off'],
    }
  },
  watch: {
    msg(m) {
      const p = m && m.payload
      if (!p || !p.text) return
      this.items.push(p)
      if (p.role === 'assistant') this.busy = false
      this.$nextTick(() => { const l = this.$refs.log; if (l) l.scrollTop = l.scrollHeight })
    },
  },
  methods: {
    ask() {
      const t = this.text.trim()
      if (!t) return
      this.send({ payload: t })
      this.text = ''
      this.busy = true
      setTimeout(() => { this.busy = false }, 30000)
    },
  },
}
</script>

<style scoped>
.ai-chat { display: flex; flex-direction: column; gap: 8px; width: 100%; }
.log { height: 280px; overflow-y: auto; display: flex; flex-direction: column; gap: 6px; padding: 8px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; }
.bubble { max-width: 85%; padding: 8px 12px; border-radius: 14px; line-height: 1.4; white-space: pre-wrap; }
.bubble.user { align-self: flex-end; background: #0f766e; color: #fff; border-bottom-right-radius: 4px; }
.bubble.assistant { align-self: flex-start; background: #fff; border: 1px solid #e2e8f0; border-bottom-left-radius: 4px; }
.thinking { color: #64748b; font-style: italic; }
.ask { display: flex; gap: 8px; }
.ask input { flex: 1; padding: 10px 12px; border: 1px solid #cbd5e1; border-radius: 8px; font: inherit; }
.ask button { padding: 10px 16px; border: 0; border-radius: 8px; background: #0f766e; color: #fff; font-weight: 600; cursor: pointer; }
.ask button:disabled { opacity: .5; }
.chips { display: flex; flex-wrap: wrap; gap: 6px; }
.chips button { padding: 4px 10px; border: 1px solid #cbd5e1; border-radius: 999px; background: #fff; font-size: 13px; cursor: pointer; }
</style>
