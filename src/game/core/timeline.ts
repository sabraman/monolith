import type { ParticleState, WorldSnapshot } from './types'

export const TICKS_PER_SECOND = 30

// Checkpoints contain only moving or settled debris still in the world.
// The geometry, erosion pattern and snow caps are derived from seed and age.
function pack(group: ParticleState) {
  const ids = group.activeIds.slice(0, group.activeCount)
  const data = new Float32Array(ids.length * 11)
  let cursor = 0
  for (const id of ids) {
    const p = id * 3
    for (let j = 0; j < 3; j++) data[cursor++] = group.positions[p + j]
    for (let j = 0; j < 3; j++) data[cursor++] = group.velocities[p + j]
    data[cursor++] = group.bornAt[id]
    data[cursor++] = group.spin[id]
    data[cursor++] = group.settled[id]
    data[cursor++] = group.life[id]
    data[cursor++] = group.maxLife[id]
  }
  return { ids, data }
}

function unpack(group: ParticleState, { ids, data }: ReturnType<typeof pack>) {
  group.activeIds.fill(0, 0, group.activeCount)
  group.active.fill(0)
  group.positions.fill(0)
  group.velocities.fill(0)
  group.bornAt.fill(0)
  group.life.fill(0)
  group.maxLife.fill(0)
  group.spin.fill(0)
  group.settled.fill(0)
  group.activeIds.set(ids)
  group.activeCount = ids.length
  let cursor = 0
  for (const id of ids) {
    group.active[id] = 1
    const p = id * 3
    for (let j = 0; j < 3; j++) group.positions[p + j] = data[cursor++]
    for (let j = 0; j < 3; j++) group.velocities[p + j] = data[cursor++]
    group.bornAt[id] = data[cursor++]
    group.spin[id] = data[cursor++]
    group.settled[id] = data[cursor++]
    group.life[id] = data[cursor++]
    group.maxLife[id] = data[cursor++]
  }
}

export function checkpoint(world: WorldSnapshot, randomState: number, commandIndex: number) {
  const { simTime, ageYears, ice, snowCover, wind, windGust, drift, gustPhase, cloudTime, weather } = world
  return {
    clock: { simTime, ageYears, ice, snowCover, wind, windGust, drift, gustPhase, cloudTime, weather },
    randomState, commandIndex,
    dust: pack(world.dust), shards: pack(world.shards),
  }
}

export type Checkpoint = ReturnType<typeof checkpoint>

export function restoreCheckpoint(world: WorldSnapshot, frame: Checkpoint) {
  Object.assign(world, frame.clock)
  unpack(world.dust, frame.dust)
  unpack(world.shards, frame.shards)
}
