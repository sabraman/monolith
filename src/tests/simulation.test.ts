import { describe, expect, it } from 'vitest'
import { createSimulation } from '../game/core/simulation'

function checksum(values: Float32Array): number {
  let total = 0
  for (let index = 0; index < values.length; index += 1) total += values[index] * (index % 17 + 1)
  return Number(total.toFixed(5))
}

describe('ErosionSimulation', () => {
  it('creates the same world for the same seed', () => {
    const first = createSimulation({ seed: 12.5 })
    const second = createSimulation({ seed: 12.5 })
    first.advance(1.4)
    second.advance(1.4)

    expect(first.snapshot().ageYears).toBeCloseTo(second.snapshot().ageYears)
    expect(checksum(first.snapshot().monolith.destruction)).toBe(checksum(second.snapshot().monolith.destruction))
    expect(checksum(first.snapshot().dust.positions)).toBe(checksum(second.snapshot().dust.positions))
  })

  it('replays weather commands after seeking', () => {
    const simulation = createSimulation({ seed: 44 })
    simulation.dispatch({ type: 'set-weather', weather: { rain: 0.8, wind: 0.7 } })
    simulation.advance(2)
    const forward = checksum(simulation.snapshot().monolith.destruction)

    simulation.seek(0)
    simulation.advance(2)
    const replay = checksum(simulation.snapshot().monolith.destruction)

    expect(replay).toBe(forward)
  })

  it('clamps reverse time at zero', () => {
    const simulation = createSimulation()
    simulation.dispatch({ type: 'set-time-scale', value: -8 })
    simulation.advance(1)
    expect(simulation.snapshot().simTime).toBe(0)
  })
})
