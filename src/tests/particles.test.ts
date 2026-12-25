import { describe, expect, it } from 'vitest'
import { erode, erosionTimes } from '../game/core/erosion'
import { createParticles, kickParticles, simulateParticles, spawnDebris } from '../game/core/particles'
import { SeededRandom } from '../game/core/rng'
import { createSimulation } from '../game/core/simulation'
import type { CursorImpulse, WorldSnapshot } from '../game/core/types'

function column() {
  return createSimulation({ width: 1, height: 3, depth: 1, cubeSize: 0.105 }).snapshot()
}

function step(world: WorldSnapshot, random: SeededRandom, ticks = 1) {
  for (let i = 0; i < ticks; i++) {
    world.simTime += 1 / 30
    simulateParticles(world, 1 / 30, random)
  }
}

describe('Erosion and debris', () => {
  it('matches the original erosion schedule at a corner and inside the monolith', () => {
    const times = erosionTimes({ width: 22, height: 52, depth: 8, cubeSize: 0.105, seed: 37.42 })
    const center = (11 * 8 + 4) * 52
    expect(times[51]).toBeCloseTo(28.1851153, 5)
    expect(times[0]).toBeCloseTo(191.5933049, 5)
    expect(times[center + 51]).toBeCloseTo(43.0191337, 5)
    expect(times[center + 50] - times[center + 51]).toBeCloseTo(0.2, 6)
    expect(times[center]).toBeCloseTo(211.4801901, 5)
  })

  it('spawns both pairs once per layer, even on an exact boundary or across multiple layers', () => {
    const world = column()
    const random = new SeededRandom(42)
    const times = new Float64Array([0.8, 0.4, 0.2])
    const spawn = (id: number) => spawnDebris(world, id, random)
    erode(world.monolith, times, 0.2, 0, spawn)
    erode(world.monolith, times, 0.3, 0.2, spawn)
    expect(world.monolith.tops[0]).toBeCloseTo((3 - 0.1 / 0.65) * 0.105, 6)
    expect(world.dust.activeCount).toBe(2)
    erode(world.monolith, times, 1.5, 0.3, spawn)
    expect(world.monolith.tops[0]).toBe(0)
    expect(world.monolith.damage).toBe(1)
    for (const group of [world.dust, world.shards]) {
      expect(group.activeCount).toBe(6)
      expect([...group.activeIds]).toEqual([4, 5, 2, 3, 0, 1])
      expect([...group.active]).toEqual([1, 1, 1, 1, 1, 1])
    }
  })

  it('matches the original wind trajectory and shard bounce while dust is still falling', () => {
    const world = column()
    world.wind = 0.75
    world.monolith.tops.fill(0)
    const random = new SeededRandom(42)
    spawnDebris(world, 2, random)
    step(world, random, 12)

    // Sampled from the HTML simulate() with the same seeded draws and 12 steps of 1/30 s.
    const p = 4 * 3
    const { dust, shards } = world
    expect(dust.positions[p]).toBeCloseTo(0.3449047, 5)
    expect(dust.positions[p + 1]).toBeCloseTo(0.1531272, 5)
    expect(dust.positions[p + 2]).toBeCloseTo(0.3011911, 5)
    expect(dust.velocities[p + 1]).toBeCloseTo(-0.5440562, 5)
    expect(dust.spin[4]).toBeCloseTo(0.4167463, 5)
    expect(shards.positions[p]).toBeCloseTo(0.1585086, 5)
    expect(shards.positions[p + 1]).toBeCloseTo(0.027, 5)
    expect(shards.positions[p + 2]).toBeCloseTo(0.1042758, 5)
    expect(shards.velocities[p + 1]).toBeCloseTo(0.2786365, 5)
    expect(shards.spin[4]).toBeCloseTo(0.2812043, 5)
    expect(shards.maxLife[4]).toBeCloseTo(7.6477566, 5)
  })

  it('lifts settled dust in a gust and releases resting shards when their support erodes', () => {
    const world = column()
    world.wind = 0
    const random = new SeededRandom(42)
    spawnDebris(world, 2, random)
    step(world, random, 10)
    expect(world.dust.settled[4]).toBe(1)
    expect(world.shards.settled[4]).toBe(1)
    world.wind = 1
    step(world, new SeededRandom(7)) // First draw falls below the lift probability.
    expect(world.dust.settled[4]).toBe(0)
    expect(world.dust.velocities[4 * 3 + 1]).toBeGreaterThan(0)
    expect(world.shards.settled[4]).toBe(1)
    world.wind = 0
    world.monolith.tops[0] = 0
    step(world, random)
    expect(world.shards.settled[4]).toBe(0)
    expect(world.shards.velocities[4 * 3 + 1]).toBeLessThan(0)
    world.snowCover = 1
    step(world, random, 60)
    expect(world.shards.positions[4 * 3 + 1]).toBeCloseTo(0.015 + 0.04 + 0.012, 6)
  })

  it('applies cursor falloff at any depth and uses the larger click radius', () => {
    const world = column()
    const random = new SeededRandom(42)
    spawnDebris(world, 0, random)
    world.weather.cursorForce = 0.5
    world.dust.positions.set([0, 0, -2, 0.2, 0, -20])
    world.shards.positions.set([0.6, 0, -2, 0, 0, 2])
    world.dust.velocities.fill(0)
    world.shards.velocities.fill(0)
    const swipe: CursorImpulse = {
      type: 'cursor-impulse', origin: [0, 0, 0], direction: [0, 0, -1], push: [2, 0, 0], burst: false,
    }
    expect(kickParticles(world, swipe, random)).toBe(true)
    expect(world.dust.velocities[0]).toBe(1)
    expect(world.dust.velocities[3]).toBeCloseTo(0.5, 6)
    expect(world.shards.velocities[0]).toBe(0)
    kickParticles(world, { ...swipe, burst: true, push: [0, 0, 0] }, random)
    expect(world.shards.velocities[1]).toBeCloseTo(2.5 * 0.5 * 0.25, 6)
    expect(world.shards.velocities[4]).toBe(0)
  })

  it('updates existing dust lifetime and clears expired particles without reordering survivors', () => {
    const world = column()
    const random = new SeededRandom(42)
    spawnDebris(world, 1, random)
    world.simTime = 3
    spawnDebris(world, 2, random)
    spawnDebris(world, 0, random)
    world.weather.dustPersistence = 0
    world.simTime = 5
    simulateParticles(world, 1 / 30, random)
    expect(world.dust.activeCount).toBe(6)
    expect(world.dust.maxLife[2]).toBe(5)
    step(world, random)
    expect(world.dust.activeCount).toBe(4)
    expect([...world.dust.activeIds]).toEqual([4, 5, 0, 1, 0, 0])
    expect(world.shards.activeCount).toBe(6)
    world.simTime = 16
    simulateParticles(world, 1 / 30, random)
    expect(world.dust).toEqual(createParticles(6, false))
    expect(world.shards).toEqual(createParticles(6, true))
  })
})
