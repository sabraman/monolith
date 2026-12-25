export class SeededRandom {
  private state: number

  constructor(seed: number) {
    this.state = (seed >>> 0) || 0x6d2b79f5
  }

  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0
    let t = this.state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  range(min: number, max: number) {
    return min + (max - min) * this.next()
  }

  snapshot() {
    return this.state
  }

  restore(state: number) {
    this.state = state
  }
}

export function hash01(value: number): number {
  const x = Math.sin(value * 127.1 + 311.7) * 43758.5453123
  return x - Math.floor(x)
}

export function smoothNoise(x: number, y: number, z: number): number {
  const value =
    Math.sin(x * 0.55 + y * 0.21) +
    Math.sin(y * 0.37 - z * 0.9 + 2) +
    Math.sin(z * 0.8 + x * 0.31 + y * 0.13 + 4)
  return value / 6 + 0.5
}
