import { TICKS_PER_SECOND } from '../core/timeline'
import type { Simulation, SimulationSave, TimedCommand, Triple, WeatherState, WorldCommand } from '../core/types'
import { DEFAULT_WEATHER } from '../core/weather'

// Keep the original slot so upgrades can load a save before writing the new format.
const SAVE_KEY = 'monolith-save-v1'
const MAX_LENGTH = 4 * 1024 * 1024
const MAX_SECONDS = 3600

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function between(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && value >= min && value <= max
}

function weatherPatch(value: unknown): value is Partial<WeatherState> {
  return record(value) && Object.entries(value).every(([key, field]) => {
    if (!Object.hasOwn(DEFAULT_WEATHER, key)) return false
    if (key === 'rainbowDust') return typeof field === 'boolean'
    return between(field, 0, key === 'cursorForce' ? 2 : 1)
  })
}

function vector(value: unknown): value is Triple {
  return Array.isArray(value) && value.length === 3 && value.every((n) => between(n, -10000, 10000))
}

function worldCommand(value: unknown): value is WorldCommand {
  if (!record(value)) return false
  if (value.type === 'set-weather') return weatherPatch(value.weather)
  return value.type === 'cursor-impulse' && typeof value.burst === 'boolean' &&
    vector(value.origin) && vector(value.push) && vector(value.direction) &&
    Math.abs(Math.hypot(...value.direction) - 1) < 0.001
}

function timeline(value: unknown): value is TimedCommand[] {
  if (!Array.isArray(value)) return false
  // After rewind, the log can extend past the saved playhead. Same-tick order matters.
  let previous = 0
  for (const entry of value) {
    if (!record(entry) || !between(entry.tick, previous, MAX_SECONDS * TICKS_PER_SECOND) ||
        !Number.isInteger(entry.tick) || !worldCommand(entry.command)) return false
    previous = entry.tick
  }
  return true
}

function decode(value: unknown): SimulationSave | null {
  if (!record(value)) return null
  const { version, seed, simTime, timeScale, weather, commands, paused } = value
  if (!between(seed, Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER) ||
      !between(simTime, 0, MAX_SECONDS) || !between(timeScale, -8, 8)) return null

  if (version === 1 && weatherPatch(weather) && Object.keys(weather).length === Object.keys(DEFAULT_WEATHER).length) {
    return {
      version: 2, seed, simTime, timeScale, paused: false,
      commands: [{ tick: 0, command: { type: 'set-weather', weather } }],
    }
  }
  if (version !== 2 || typeof paused !== 'boolean' || !timeline(commands)) return null
  return { version, seed, simTime, timeScale, paused, commands }
}

function readSave(): SimulationSave | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY)
    return raw && raw.length <= MAX_LENGTH ? decode(JSON.parse(raw)) : null
  } catch {
    return null
  }
}

export function saveGame(simulation: Simulation): boolean {
  try {
    const save = simulation.save()
    if (!decode(save)) return false
    const raw = JSON.stringify(save)
    if (raw.length > MAX_LENGTH) return false
    localStorage.setItem(SAVE_KEY, raw)
    return true
  } catch {
    return false
  }
}

export function loadGame(simulation: Simulation): boolean {
  const save = readSave()
  if (!save) return false
  simulation.restore(save)
  return true
}

export function hasSave(): boolean {
  return readSave() !== null
}
