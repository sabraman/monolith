type Sample = (seconds: number) => number

function scatter(buffer: AudioBuffer, count: number, duration: number, gain: number, createHit: () => Sample) {
  const data = buffer.getChannelData(0)
  const { sampleRate } = buffer
  for (let hit = 0; hit < count; hit++) {
    const start = Math.floor(Math.random() * data.length)
    const sample = createHit()
    const length = Math.min(data.length - start, Math.floor(sampleRate * duration))
    for (let i = 0; i < length; i++) data[start + i] += sample(i / sampleRate) * gain
  }
}

export function createBuffers(context: BaseAudioContext) {
  const { sampleRate } = context
  const mono = (seconds: number) => context.createBuffer(1, sampleRate * seconds, sampleRate)
  const noise = mono(6)
  const data = noise.getChannelData(0)
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1
    b0 = 0.99886 * b0 + white * 0.0555179
    b1 = 0.99332 * b1 + white * 0.0750759
    b2 = 0.969 * b2 + white * 0.153852
    b3 = 0.8665 * b3 + white * 0.3104856
    b4 = 0.55 * b4 + white * 0.5329522
    b5 = -0.7616 * b5 - white * 0.016898
    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.055
    b6 = white * 0.115926
  }

  const drops = mono(8)
  scatter(drops, 95, 0.18, 0.22, () => {
    const start = 420 + Math.random() * 620
    const end = start * (0.62 + 0.22 * Math.random())
    const amplitude = 0.45 + 0.55 * Math.random()
    let phase = 0
    return (t) => {
      const envelope = Math.sin(Math.min(1, t * 65) * Math.PI * 0.5) * Math.exp(-t * 28)
      const frequency = end + (start - end) * Math.exp(-t * 38)
      phase += (6.2831853 * frequency) / sampleRate
      return Math.sin(phase) * envelope * amplitude
    }
  })

  const bells = mono(12)
  const frequencies = [110, 165, 220, 247, 330]
  scatter(bells, 7, 3, 0.12, () => {
    const frequency = frequencies[Math.floor(Math.random() * frequencies.length)]
    return (t) => Math.sin(6.283 * frequency * t) * Math.exp(-t * 1.6) * Math.min(1, t * 50)
  })

  return { noise, drops, bells }
}

export function reverseBuffer(context: BaseAudioContext, buffer: AudioBuffer) {
  const reversed = context.createBuffer(1, buffer.length, buffer.sampleRate)
  const samples = reversed.getChannelData(0)
  samples.set(buffer.getChannelData(0))
  samples.reverse()
  return reversed
}
