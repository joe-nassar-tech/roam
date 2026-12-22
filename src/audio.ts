import { duration, randomStream, seed } from './score'
import type { Cue, Sound } from './score'

const master = 1.25

/** The same small synthesizer feeds live Web Audio and an offline capture. */
function schedule(ctx: BaseAudioContext, bus: GainNode, start: number, cue: Cue, voices?: Set<AudioScheduledSourceNode>) {
  function track(source: AudioScheduledSourceNode) {
    if (!voices) return
    voices.add(source)
    source.onended = () => {
      voices.delete(source)
      source.disconnect()
    }
  }
  const at = start + cue.time
  const random = randomStream(seed + Math.round(cue.time * 1000))
  function envelope(offset: number, length: number, level: number, attack = 0.009) {
    const gain = ctx.createGain()
    const t = at + offset
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(level * cue.volume, t + attack)
    gain.gain.exponentialRampToValueAtTime(level * cue.volume * 0.13, t + length * 0.73)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length)
    gain.connect(bus)
    return gain
  }
  function tone(offset: number, length: number, from: number, to: number, level: number) {
    const osc = ctx.createOscillator()
    const t = at + offset
    osc.frequency.setValueAtTime(from, t)
    osc.frequency.exponentialRampToValueAtTime(to, t + length * 0.7)
    osc.connect(envelope(offset, length, level))
    track(osc)
    osc.start(t)
    osc.stop(t + length)
  }
  function cloth(offset: number, length: number, hz: number, end: number, level: number, teeth = 0) {
    const noise = ctx.createBufferSource()
    const t = at + offset
    const buffer = ctx.createBuffer(1, Math.ceil(length * ctx.sampleRate), ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) {
      const x = i / data.length
      const grain = teeth ? 0.62 + 0.38 * Math.cos(teeth * x * (1 + x)) : 1
      data[i] = (2 * random() - 1) * grain * Math.sin(x * Math.PI)
    }
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = 0.68
    filter.frequency.setValueAtTime(hz, t)
    filter.frequency.exponentialRampToValueAtTime(end, t + length)
    noise.buffer = buffer
    noise.connect(filter)
    filter.connect(envelope(offset, length, level, length * 0.40))
    track(noise)
    noise.start(t)
  }

  switch (cue.sound) {
    case 'zip':
      cloth(0, 0.32, 900, 5100, 0.54, 96)
      tone(0.2, 0.065, 2100, 1440, 0.04)
      break
    case 'brush':
      cloth(0, 0.29, 1800, 420, 0.36)
      cloth(0.064, 0.18, 450, 1900, 0.29)
      break
    case 'land':
      tone(0, 0.26, 172, 48, 0.43)
      tone(0, 0.13, 355, 102, 0.14)
      cloth(0, 0.14, 850, 215, 0.53)
      break
    case 'stretch':
      cloth(0, 0.54, 318, 1160, 0.39, 31)
      tone(0.05, 0.29, 92, 157, 0.18)
      break
    case 'pop':
      tone(0, 0.22, 160, 920, 0.46)
      tone(0.035, 0.16, 320, 1200, 0.14)
      cloth(0, 0.18, 1560, 520, 0.49)
      break
    case 'tap':
      tone(0, 0.084, 670, 298, 0.25)
      break
    case 'chime':
      tone(0, 0.31, 659, 659, 0.13)
      tone(0.105, 0.36, 988, 988, 0.12)
      tone(0.21, 0.4, 1319, 1319, 0.09)
      break
    case 'scan':
      tone(0, 0.19, 484, 762, 0.12)
      break
  }
}

export class Soundtrack {
  private ctx?: AudioContext
  private bus?: GainNode
  private muted = false
  private voices = new Set<AudioScheduledSourceNode>()
  unlock() {
    if (!window.AudioContext) return
    try {
      this.ctx ??= new AudioContext()
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {})
    } catch { /* The visual gestures still work with audio disabled. */ }
  }
  play(cues: Cue[]) {
    const ctx = this.ctx
    if (!ctx) return
    this.stop()
    this.bus = ctx.createGain()
    this.bus.gain.value = this.muted ? 0 : master
    this.bus.connect(ctx.destination)
    const now = ctx.currentTime
    for (const cue of cues) schedule(ctx, this.bus, now, cue, this.voices)
  }
  effect(sound: Sound) {
    if (!this.ctx || this.muted) return
    if (!this.bus) this.play([])
    if (this.bus) schedule(this.ctx, this.bus, this.ctx.currentTime, { time: 0, sound, volume: 0.7 }, this.voices)
  }
  mute(value: boolean) {
    this.muted = value
    if (this.bus && this.ctx) this.bus.gain.setTargetAtTime(value ? 0 : master, this.ctx.currentTime, 0.008)
  }
  stop() {
    for (const source of this.voices) {
      source.onended = null
      source.stop()
      source.disconnect()
    }
    this.voices.clear()
    this.bus?.disconnect()
    this.bus = undefined
  }
  dispose() {
    this.stop()
    void this.ctx?.close()
    this.ctx = undefined
  }
}

export async function renderAudio(cues: Cue[]) {
  const ctx = new OfflineAudioContext(1, duration * 48000, 48000)
  const bus = ctx.createGain()
  bus.gain.value = master
  bus.connect(ctx.destination)
  for (const cue of cues) schedule(ctx, bus, 0, cue)
  const samples = (await ctx.startRendering()).getChannelData(0)
  const pcm = new Int16Array(samples.length)
  for (let i = 0; i < samples.length; i++) pcm[i] = Math.round(Math.min(1, Math.max(-1, samples[i])) * 32767)
  const bytes = new Uint8Array(pcm.buffer)
  let str = ''
  for (let i = 0; i < bytes.length; i += 8192) str += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return btoa(str)
}
