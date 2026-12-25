import { createBuffers, reverseBuffer } from './buffers'

export interface AudioFrameInput {
  speed: number
  wind: number
  rain: number
  volume: number
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

function createGraph(context: AudioContext) {
  const master = context.createGain()
  master.gain.value = 0
  master.connect(context.destination)
  const buffers = createBuffers(context)
  const sources: AudioScheduledSourceNode[] = []

  function loop(buffer: AudioBuffer, type: BiquadFilterType, frequency: number, q: number) {
    const source = context.createBufferSource()
    const filter = context.createBiquadFilter()
    const gain = context.createGain()
    source.buffer = buffer
    source.loop = true
    filter.type = type
    filter.frequency.value = frequency
    filter.Q.value = q
    gain.gain.value = 0
    source.connect(filter).connect(gain).connect(master)
    source.start()
    sources.push(source)
    return { source, filter, gain: gain.gain }
  }

  function pair(buffer: AudioBuffer, type: BiquadFilterType, frequency: number, q: number) {
    return [loop(buffer, type, frequency, q), loop(reverseBuffer(context, buffer), type, frequency, q)]
  }

  const wind = loop(buffers.noise, 'bandpass', 280, 0.8)
  const rain = pair(buffers.noise, 'lowpass', 1150, 0.55)
  const drops = pair(buffers.drops, 'bandpass', 760, 1.2)
  const bells = pair(buffers.bells, 'lowpass', 1500, 0.7)

  const drone = context.createGain()
  drone.gain.value = 0.07
  drone.connect(master)
  for (const frequency of [55, 55.4, 82.5]) {
    const oscillator = context.createOscillator()
    oscillator.frequency.value = frequency
    oscillator.connect(drone)
    oscillator.start()
    sources.push(oscillator)
  }
  return { context, master, sources, wind, rain, drops, bells, noise: buffers.noise, direction: 1 }
}

type AudioGraph = ReturnType<typeof createGraph>

function whoosh({ context, master, noise }: AudioGraph, forward: boolean) {
  const t = context.currentTime
  const gain = context.createGain()
  const filter = context.createBiquadFilter()
  const source = context.createBufferSource()
  const tone = context.createOscillator()
  source.buffer = noise
  filter.type = 'bandpass'
  filter.Q.value = 4
  filter.frequency.setValueAtTime(forward ? 150 : 2500, t)
  filter.frequency.exponentialRampToValueAtTime(forward ? 2500 : 150, t + 1.2)
  tone.frequency.setValueAtTime(forward ? 80 : 320, t)
  tone.frequency.exponentialRampToValueAtTime(forward ? 320 : 80, t + 1.2)
  gain.gain.setValueAtTime(0.001, t)
  gain.gain.exponentialRampToValueAtTime(0.5, t + (forward ? 0.25 : 1))
  gain.gain.exponentialRampToValueAtTime(0.001, t + 1.3)
  source.connect(filter).connect(gain)
  tone.connect(gain)
  gain.connect(master)
  source.start(t)
  tone.start(t)
  source.stop(t + 1.4)
  tone.stop(t + 1.4)
}

export class AudioEngine {
  private graph: AudioGraph | null = null

  async resume(): Promise<void> {
    if (!this.graph) {
      const Audio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Audio) return
      this.graph = createGraph(new Audio())
    }
    const { context } = this.graph
    if (context.state === 'suspended') await context.resume()
  }

  update({ speed, wind, rain, volume }: AudioFrameInput): void {
    const graph = this.graph
    if (!graph) return
    const t = graph.context.currentTime
    const magnitude = Math.abs(speed)
    const running = magnitude > 0.0001
    if (running && Math.sign(speed) !== graph.direction) {
      graph.direction = Math.sign(speed)
      whoosh(graph, speed > 0)
    }

    const index = graph.direction > 0 ? 0 : 1
    const rate = running ? clamp((magnitude / 0.6) ** 0.65, 0.12, 2.4) : 0.12
    const density = running ? clamp((magnitude / 0.6) ** 0.5, 0.18, 1.35) : 0
    const intensity = Math.min(1.2, 0.5 + rate * 0.6)
    const windGain = running ? wind * 0.55 * (0.8 + 0.2 * Math.sin(t * 0.7)) : 0
    graph.master.gain.setTargetAtTime(volume, t, 0.12)
    graph.wind.gain.setTargetAtTime(windGain, t, 0.18)
    graph.wind.filter.frequency.setTargetAtTime(180 + wind * 420 + Math.sin(t * 0.43) * 70, t, 0.2)
    graph.wind.source.playbackRate.setTargetAtTime(clamp(0.5 + rate * 0.5, 0.4, 1.8), t, 0.2)

    for (let i = 0; i < 2; i++) {
      const active = running && i === index
      const wet = active && rain > 0.001
      const bed = graph.rain[i]
      const drop = graph.drops[i]
      const bell = graph.bells[i]
      bed.gain.setTargetAtTime(wet ? rain * (0.42 + 0.32 * Math.min(1, density)) : 0, t, 0.22)
      bed.filter.frequency.setTargetAtTime(520 + rain * 620 * intensity, t, 0.25)
      bed.source.playbackRate.setTargetAtTime(clamp(0.35 + rate * 0.65, 0.2, 2.2), t, 0.22)
      drop.gain.setTargetAtTime(wet ? rain * 0.26 * density : 0, t, 0.22)
      drop.filter.frequency.setTargetAtTime(460 + rain * 380 * Math.min(1.2, 0.55 + rate * 0.55), t, 0.25)
      drop.source.playbackRate.setTargetAtTime(rate, t, 0.2)
      bell.gain.setTargetAtTime(active ? 0.45 * intensity : 0, t, 0.22)
      bell.source.playbackRate.setTargetAtTime(clamp(rate, 0.15, 2.2), t, 0.22)
    }
  }

  dispose(): void {
    if (!this.graph) return
    const { context, sources, master } = this.graph
    this.graph = null
    for (const source of sources) {
      source.stop()
      source.disconnect()
    }
    master.disconnect()
    void context.close()
  }
}
