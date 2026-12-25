import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createSimulation } from '../game/core/simulation'
import { DEFAULT_WEATHER } from '../game/core/weather'
import { hasSave, loadGame, saveGame } from '../game/persistence/saveSchema'

const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
const makeGame = () => createSimulation({ width: 2, height: 3, depth: 2 })
const slot = 'monolith-save-v1'

beforeEach(() => {
  const values = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (key: string) => values.get(key) ?? null, setItem: values.set.bind(values) },
  })
})

afterEach(() => {
  if (original) Object.defineProperty(globalThis, 'localStorage', original)
  else Reflect.deleteProperty(globalThis, 'localStorage')
})

describe('local saves', () => {
  it('migrates the full v1 weather to tick zero', () => {
    const weather = { ...DEFAULT_WEATHER, wind: 0.8, snow: 1, cursorForce: 2 }
    localStorage.setItem(slot, JSON.stringify({ version: 1, seed: 91.17, simTime: 2, timeScale: -1, weather }))
    const game = makeGame()
    expect(hasSave()).toBe(true)
    expect(loadGame(game)).toBe(true)
    expect(game.snapshot().ice).toBeCloseTo(0.2)
    expect(game.save()).toEqual({
      version: 2, seed: 91.17, simTime: 2, timeScale: -1, paused: false,
      commands: [{ tick: 0, command: { type: 'set-weather', weather } }],
    })
  })

  it('preserves same-tick order and future commands after rewind', () => {
    const game = makeGame()
    game.advance(1)
    game.dispatch({ type: 'set-weather', weather: { rain: 0.8 } })
    game.dispatch({ type: 'set-weather', weather: { rain: 0.4 } })
    game.seek(0)
    game.dispatch({ type: 'pause', value: true })
    expect(saveGame(game)).toBe(true)
    const loaded = makeGame()
    expect(loadGame(loaded)).toBe(true)
    expect(loaded.save()).toEqual(game.save())
    expect(loaded.seek(2).world.weather.rain).toBe(0.4)
  })

  it('rejects invalid data before altering the current run', () => {
    const game = makeGame()
    const before = game.save()
    const command = { type: 'set-weather', weather: { fog: 0.6 } }
    const invalid = [
      { version: 3 }, { simTime: 1e12 }, { timeScale: 9 }, { paused: 1 },
      { commands: [{ tick: 2, command }, { tick: 1, command }] },
      { commands: [{ tick: -1, command }] },
      { commands: [{ tick: 1, command: { ...command, weather: { wind: '1' } } }] },
      { commands: [{ tick: 1, command: { type: 'cursor-impulse', push: [1, 2] } }] },
    ]
    for (const raw of ['{', ...invalid.map((patch) => JSON.stringify({ ...before, ...patch }))]) {
      localStorage.setItem(slot, raw)
      expect(hasSave()).toBe(false)
      expect(loadGame(game)).toBe(false)
    }
    expect(game.save()).toEqual(before)
  })

  it('tolerates disabled storage', () => {
    Object.defineProperty(globalThis, 'localStorage', { get() { throw new Error('Storage disabled') } })
    const game = makeGame()
    expect(hasSave()).toBe(false)
    expect(saveGame(game)).toBe(false)
    expect(loadGame(game)).toBe(false)
  })
})
