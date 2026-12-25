export interface WeatherState {
  wind: number
  rain: number
  clouds: number
  fog: number
  snow: number
  dustPersistence: number
  cursorForce: number
  rainbowDust: boolean
}

export interface WorldConfig {
  seed: number
  width: number
  height: number
  depth: number
  cubeSize: number
}

export interface MonolithState extends WorldConfig {
  destruction: Float32Array
  tops: Float32Array
  damage: number
}

export interface ParticleState {
  count: number
  activeIds: Uint32Array
  activeCount: number
  positions: Float32Array
  velocities: Float32Array
  active: Uint8Array
  bornAt: Float32Array
  life: Float32Array
  maxLife: Float32Array
  spin: Float32Array
  settled: Uint8Array
}

export interface WorldSnapshot {
  simTime: number
  timeScale: number
  paused: boolean
  ageYears: number
  ice: number
  snowCover: number
  wind: number
  windGust: number
  gustPhase: number
  drift: number
  cloudTime: number
  weather: WeatherState
  monolith: MonolithState
  dust: ParticleState
  shards: ParticleState
}

export type SimulationEvent =
  | { type: 'ripple'; x: number; z: number; strength: number }
  | { type: 'clear-ripples' }

export type Triple = [number, number, number]

export interface CursorImpulse {
  type: 'cursor-impulse'
  origin: Triple
  direction: Triple
  push: Triple
  burst: boolean
}

export type WorldCommand = { type: 'set-weather'; weather: Partial<WeatherState> } | CursorImpulse
export type GameCommand =
  | WorldCommand
  | { type: 'set-time-scale'; value: number }
  | { type: 'cursor-ripple'; x: number; z: number; strength: number }
  | { type: 'pause'; value: boolean }
  | { type: 'reset'; seed?: number }
  | { type: 'seek'; simTime: number }

export interface SimulationFrame {
  simTime: number
  world: WorldSnapshot
  events: readonly SimulationEvent[]
}

export interface TimedCommand {
  tick: number
  command: WorldCommand
}

export interface SimulationSave {
  version: 2
  seed: number
  simTime: number
  timeScale: number
  paused: boolean
  commands: TimedCommand[]
}

export interface Simulation {
  reset(seed?: number): void
  dispatch(command: GameCommand): void
  advance(realDt: number): SimulationFrame
  seek(simTime: number): SimulationFrame
  snapshot(): WorldSnapshot
  save(): SimulationSave
  restore(save: SimulationSave): SimulationFrame
}
