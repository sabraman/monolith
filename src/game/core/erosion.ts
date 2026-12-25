import { hash01, smoothNoise } from './rng'
import type { MonolithState, WorldConfig } from './types'

export function createMonolith(config: WorldConfig): MonolithState {
  const { width, height, depth, cubeSize } = config
  return {
    ...config,
    damage: 0,
    tops: new Float32Array(width * depth).fill(height * cubeSize),
    destruction: new Float32Array(width * height * depth),
  }
}

export function erosionTimes({ width, height, depth, seed }: WorldConfig) {
  const death = new Float64Array(width * height * depth)
  for (let x = 0; x < width; x++) {
    for (let z = 0; z < depth; z++) {
      const edge = Number(x === 0 || x === width - 1) + Number(z === 0 || z === depth - 1)
      let previous = 0
      for (let y = height - 1; y >= 0; y--) {
        const id = (x * depth + z) * height + y
        const jitter = hash01(id * 7.13 + seed) * 7
        const time = 8 + (height - 1 - y) * 3.4 + smoothNoise(x + seed, y + seed, z) * 44 - edge * 9 + jitter
        previous = death[id] = Math.max(previous + 0.2, time)
      }
    }
  }
  return death
}

// Each column erodes from the top. Only its remaining height supports snow and debris.
export function erode(
  monolith: MonolithState,
  death: Float64Array,
  age: number,
  previousAge = age,
  onBirth?: (cube: number) => void,
) {
  const { height, cubeSize, destruction, tops } = monolith
  let total = 0
  for (let column = 0; column < tops.length; column++) {
    let top = 0
    const base = column * height
    for (let y = height - 1; y >= 0; y--) {
      const id = base + y
      const elapsed = age - death[id]
      if (elapsed < 0) {
        if (top === 0) top = (y + 1) * cubeSize
        if (!onBirth) destruction.fill(0, base, id + 1)
        break
      }
      if (death[id] > previousAge) onBirth?.(id)
      const damage = Math.min(1, elapsed / 0.65)
      destruction[id] = damage
      total += damage
      if (top === 0 && damage < 0.995) top = (y + 1 - damage) * cubeSize
    }
    tops[column] = top
  }
  monolith.damage = total / destruction.length
}
