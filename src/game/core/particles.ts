import { hash01, type SeededRandom } from './rng'
import type { CursorImpulse, MonolithState, ParticleState, WorldSnapshot } from './types'
import { WIND_DIRECTION } from './weather'

// The prototype numbers all dust before all shards. Only the immutable ID noise is cached.
const windNoise = new WeakMap<ParticleState, Float64Array>()

function noiseFor(group: ParticleState, shard: boolean) {
  let noise = windNoise.get(group)
  if (!noise) {
    const offset = shard ? group.count : 0
    noise = Float64Array.from({ length: group.count }, (_, id) => hash01((offset + id) * 1.73))
    windNoise.set(group, noise)
  }
  return noise
}

export function createParticles(count: number, shard: boolean): ParticleState {
  const group: ParticleState = {
    count,
    activeIds: new Uint32Array(count),
    activeCount: 0,
    positions: new Float32Array(count * 3),
    velocities: new Float32Array(count * 3),
    active: new Uint8Array(count),
    bornAt: new Float32Array(count),
    life: new Float32Array(count),
    maxLife: new Float32Array(count),
    spin: new Float32Array(count),
    settled: new Uint8Array(count),
  }
  noiseFor(group, shard)
  return group
}

function dustLifetime(persistence: number) {
  return 5 + persistence * persistence * 180
}

export function spawnDebris(world: WorldSnapshot, cube: number, random: SeededRandom) {
  const { width, height, depth, cubeSize } = world.monolith
  const column = Math.floor(cube / height)
  const x = (Math.floor(column / depth) - (width - 1) / 2) * cubeSize
  const y = (cube % height + 0.5) * cubeSize
  const z = (column % depth - (depth - 1) / 2) * cubeSize
  const dustLife = dustLifetime(world.weather.dustPersistence)

  for (const group of [world.dust, world.shards]) {
    const { positions, velocities } = group
    for (let j = 0; j < 2; j++) {
      const id = cube * 2 + j
      const p = id * 3
      group.activeIds[group.activeCount++] = id
      group.active[id] = 1
      group.bornAt[id] = world.simTime
      group.maxLife[id] = group === world.dust ? dustLife : 7 + hash01(cube * 19 + j * 37 + 2) * 5
      positions[p] = x + (random.next() - 0.5) * cubeSize * 0.8
      positions[p + 1] = y + (random.next() - 0.5) * cubeSize * 0.4
      positions[p + 2] = z + (random.next() - 0.5) * cubeSize * 0.8
      velocities[p] = (random.next() - 0.5) * 0.4
      velocities[p + 1] = 0.1 + random.next() * 0.2
      velocities[p + 2] = (random.next() - 0.5) * 0.4
    }
  }
}

function clearParticle(group: ParticleState, id: number) {
  const p = id * 3
  group.positions.fill(0, p, p + 3)
  group.velocities.fill(0, p, p + 3)
  group.active[id] = group.settled[id] = 0
  group.bornAt[id] = group.life[id] = group.maxLife[id] = group.spin[id] = 0
}

function supportAt(monolith: MonolithState, x: number, z: number, floor: number) {
  const { width, depth, cubeSize, tops } = monolith
  const gx = Math.round(x / cubeSize + (width - 1) / 2)
  const gz = Math.round(z / cubeSize + (depth - 1) / 2)
  if (gx < 0 || gx >= width || gz < 0 || gz >= depth) return floor
  return Math.max(floor, tops[gx * depth + gz])
}

export function simulateParticles(world: WorldSnapshot, dt: number, random: SeededRandom) {
  const { simTime: t, wind, monolith } = world
  const floor = 0.015 + world.snowCover * 0.04
  const dustLife = dustLifetime(world.weather.dustPersistence)
  const friction = Math.exp(-dt * 6)

  for (const group of [world.dust, world.shards]) {
    const shard = group === world.shards
    const radius = shard ? 0.012 : 0.015
    const gravity = shard ? 4.2 : 1.6
    const noise = noiseFor(group, shard)
    const { activeIds, activeCount, positions, velocities, settled, spin } = group
    let retained = 0
    for (let n = 0; n < activeCount; n++) {
      const id = activeIds[n]
      const life = Math.max(0, t - group.bornAt[id])
      const limit = shard ? group.maxLife[id] : dustLife
      if (life > limit) {
        clearParticle(group, id)
        continue
      }
      activeIds[retained++] = id
      group.life[id] = life
      group.maxLife[id] = limit

      const p = id * 3
      const x = positions[p], y = positions[p + 1], z = positions[p + 2]
      const r = noise[id]
      const sail = shard ? 0.3 + 0.8 * r : 2 + 6 * r
      const gust = Math.max(0, 0.7 + 0.45 * Math.sin(t * 1.3 - x * 0.5 - z * 0.2)
        + 0.3 * Math.sin(t * 3.1 - x * 1.3 + z))
      const speed = wind * gust * 3.2
      if (settled[id]) {
        const ground = supportAt(monolith, x, z, floor) + radius
        if (y > ground + 0.03) {
          settled[id] = 0
        } else if (speed * sail > (shard ? 1 + 2.5 * r : 5 + 9 * r) && random.next() < dt * 1.5) {
          settled[id] = 0
          velocities[p + 1] = 0.2 + random.next() * (shard ? 0.5 : 0.9)
        } else {
          positions[p + 1] = Math.max(y, ground)
          continue
        }
      }

      const sway = (Math.sin(x * 1.7 + t * 1.9) + Math.cos(z * 2.1 - t * 1.4)) * wind * 0.9
      const airX = WIND_DIRECTION.x * speed - WIND_DIRECTION.z * sway + Math.sin(z * 2.3 + y * 3 + t * 2.2) * wind * 0.5
      const airZ = WIND_DIRECTION.z * speed + WIND_DIRECTION.x * sway + Math.cos(x * 2.7 - y * 2 + t * 1.8) * wind * 0.5
      const airY = Math.sin(x * 1.9 - t * 2.6) * Math.cos(z * 1.6 + t * 1.7) * wind * gust * 1.4
      const drag = 1 - Math.exp(-dt * sail)
      velocities[p] += (airX - velocities[p]) * drag
      velocities[p + 1] += (airY - velocities[p + 1]) * drag - gravity * dt
      velocities[p + 2] += (airZ - velocities[p + 2]) * drag

      let nx = x + velocities[p] * dt
      let ny = y + velocities[p + 1] * dt
      let nz = z + velocities[p + 2] * dt
      let support = supportAt(monolith, nx, nz, floor)
      if (support > ny + 0.15) {
        nx = x
        nz = z
        velocities[p] *= -0.2
        velocities[p + 2] *= -0.2
        support = supportAt(monolith, x, z, floor)
      }
      if (ny <= support + radius) {
        ny = support + radius
        if (shard && velocities[p + 1] < -0.8) {
          velocities[p + 1] *= -0.2
        } else {
          velocities[p + 1] = 0
          velocities[p] *= friction
          velocities[p + 2] *= friction
          if (Math.hypot(velocities[p], velocities[p + 2]) < 0.12) {
            velocities[p] = velocities[p + 2] = 0
            settled[id] = 1
          }
        }
      } else {
        const travel = Math.hypot(velocities[p], velocities[p + 1], velocities[p + 2])
        spin[id] = Math.min(30, spin[id] + dt * Math.min(1.5, travel))
      }
      positions[p] = Math.max(-30, Math.min(30, nx))
      positions[p + 1] = Math.min(12, ny)
      positions[p + 2] = Math.max(-30, Math.min(30, nz))
    }
    activeIds.fill(0, retained, activeCount)
    group.activeCount = retained
  }
}

export function kickParticles(world: WorldSnapshot, command: CursorImpulse, random: SeededRandom): boolean {
  const force = world.weather.cursorForce
  if (force <= 0) return false
  const { origin, direction, burst, push } = command
  const radius = burst ? 0.8 : 0.4
  let hit = false
  for (const group of [world.dust, world.shards]) {
    const { positions, velocities } = group
    for (let n = 0; n < group.activeCount; n++) {
      const id = group.activeIds[n]
      const p = id * 3
      const x = positions[p] - origin[0]
      const y = positions[p + 1] - origin[1]
      const z = positions[p + 2] - origin[2]
      const depth = Math.max(0, x * direction[0] + y * direction[1] + z * direction[2])
      const dx = x - direction[0] * depth
      const dy = y - direction[1] * depth
      const dz = z - direction[2] * depth
      const squared = dx * dx + dy * dy + dz * dz
      if (squared >= radius * radius) continue
      hit = true
      const falloff = (1 - Math.sqrt(squared) / radius) * force
      velocities[p] += (push[0] + (burst ? (random.next() - 0.5) * 4 : 0)) * falloff
      velocities[p + 1] += (push[1] + (burst ? 2.5 : 0)) * falloff
      velocities[p + 2] += (push[2] + (burst ? (random.next() - 0.5) * 4 : 0)) * falloff
      group.settled[id] = 0
    }
  }
  return hit
}
