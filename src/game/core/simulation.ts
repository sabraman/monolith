import { defaultScenario } from '../content/scenarios'
import { createMonolith, erode, erosionTimes } from './erosion'
import { createParticles, kickParticles, simulateParticles, spawnDebris } from './particles'
import { SeededRandom } from './rng'
import { checkpoint, restoreCheckpoint, TICKS_PER_SECOND, type Checkpoint } from './timeline'
import type {
  GameCommand, Simulation, SimulationEvent, SimulationFrame, SimulationSave,
  TimedCommand, WorldCommand, WorldConfig, WorldSnapshot,
} from './types'
import { DEFAULT_WEATHER, updateWeather } from './weather'

const DEFAULT_CONFIG: WorldConfig = {
  seed: defaultScenario.seed, width: 22, height: 52, depth: 8, cubeSize: 0.105,
}
const STEP = 1 / TICKS_PER_SECOND

function createWorld(config: WorldConfig): WorldSnapshot {
  const monolith = createMonolith(config)
  const count = monolith.destruction.length * 2
  return {
    simTime: 0, timeScale: 1, paused: false, ageYears: 0,
    ice: 0, snowCover: 0, gustPhase: 0, drift: 0, cloudTime: 0,
    wind: DEFAULT_WEATHER.wind, windGust: DEFAULT_WEATHER.wind * 0.75,
    weather: { ...DEFAULT_WEATHER }, monolith,
    dust: createParticles(count, false), shards: createParticles(count, true),
  }
}

export class ErosionSimulation implements Simulation {
  private config: WorldConfig
  private world: WorldSnapshot
  private death: Float64Array
  private random: SeededRandom
  private tick = 0
  private playhead = 0
  private commands: TimedCommand[] = []
  private commandIndex = 0
  private events: SimulationEvent[] = []
  private checkpoints: Checkpoint[] = []
  private reverseWindow = new Map<number, Checkpoint>()

  constructor(config: Partial<WorldConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config }
    this.world = createWorld(this.config)
    this.death = erosionTimes(this.config)
    this.random = new SeededRandom(Math.round(this.config.seed * 1000))
    this.checkpoints.push(this.capture())
  }

  reset(seed = this.config.seed) {
    this.config = { ...this.config, seed }
    this.world = createWorld(this.config)
    this.death = erosionTimes(this.config)
    this.random = new SeededRandom(Math.round(seed * 1000))
    this.tick = this.playhead = this.commandIndex = 0
    this.commands = []
    this.events = [{ type: 'clear-ripples' }]
    this.checkpoints = [this.capture()]
    this.reverseWindow.clear()
  }

  snapshot() {
    return this.world
  }

  dispatch(command: GameCommand) {
    switch (command.type) {
      case 'reset':
        return this.reset(command.seed)
      case 'seek':
        this.moveTo(command.simTime * TICKS_PER_SECOND)
        return
      case 'pause':
        this.world.paused = command.value
        return
      case 'set-time-scale':
        this.world.timeScale = Math.max(-8, Math.min(8, command.value))
        return
      case 'cursor-ripple':
        this.events.push({ ...command, type: 'ripple' })
        return
      case 'cursor-impulse':
        if (this.world.paused || this.world.timeScale <= 0) return
    }

    if (!this.apply(command)) return
    // A real edit in the past starts a new branch. Merely watching preserves the future.
    this.commands.length = this.commandIndex
    this.commands.push({ tick: this.tick, command: structuredClone(command) })
    this.commandIndex++
    this.checkpoints.length = Math.floor(this.tick / TICKS_PER_SECOND) + 1
    this.reverseWindow.clear()
  }

  private apply(command: WorldCommand) {
    if (command.type === 'cursor-impulse') return kickParticles(this.world, command, this.random)
    this.world.weather = { ...this.world.weather, ...command.weather }
    return true
  }

  private applyRecordedInput() {
    while (this.commands[this.commandIndex]?.tick === this.tick) {
      this.apply(this.commands[this.commandIndex++].command)
    }
  }

  advance(realDt: number) {
    if (!this.world.paused && this.world.timeScale !== 0) {
      this.moveTo(this.playhead + realDt * this.world.timeScale * TICKS_PER_SECOND)
    }
    return this.frame()
  }

  seek(simTime: number) {
    this.moveTo(simTime * TICKS_PER_SECOND)
    return this.frame()
  }

  save(): SimulationSave {
    return {
      version: 2, seed: this.config.seed, simTime: this.playhead / TICKS_PER_SECOND,
      timeScale: this.world.timeScale, paused: this.world.paused,
      commands: structuredClone(this.commands),
    }
  }

  restore(save: SimulationSave) {
    this.reset(save.seed)
    this.commands = structuredClone(save.commands)
    this.world.timeScale = save.timeScale
    this.world.paused = save.paused
    this.applyRecordedInput()
    this.moveTo(save.simTime * TICKS_PER_SECOND)
    // Keep the reset event for the next render pass after loading.
    return { simTime: this.world.simTime, world: this.world, events: [] }
  }

  private frame(): SimulationFrame {
    const events = this.events
    this.events = []
    return { simTime: this.world.simTime, world: this.world, events }
  }

  private capture() {
    return checkpoint(this.world, this.random.snapshot(), this.commandIndex)
  }

  private resumeAt(tick: number, entry: Checkpoint) {
    this.tick = tick
    this.commandIndex = entry.commandIndex
    this.random.restore(entry.randomState)
    restoreCheckpoint(this.world, entry)
    erode(this.world.monolith, this.death, this.world.ageYears)
    this.applyRecordedInput()
  }

  private moveTo(ticks: number) {
    if (!Number.isFinite(ticks)) return
    this.playhead = Math.max(0, ticks)
    const target = Math.floor(this.playhead + 1e-8)
    if (target === this.tick) return

    const backwards = target < this.tick
    if (backwards) {
      const cached = this.reverseWindow.get(target)
      if (cached) return this.resumeAt(target, cached)
      this.reverseWindow.clear()
    }
    const second = Math.min(Math.floor(target / TICKS_PER_SECOND), this.checkpoints.length - 1)
    const base = second * TICKS_PER_SECOND
    if (backwards || base > this.tick) this.resumeAt(base, this.checkpoints[second])

    // During rewind replay a second only once, then walk its exact states backwards.
    while (this.tick < target) {
      this.step()
      if (this.tick % TICKS_PER_SECOND === 0) {
        this.checkpoints[this.tick / TICKS_PER_SECOND] ??= this.capture()
      } else if (backwards) {
        this.reverseWindow.set(this.tick, this.capture())
      }
    }
  }

  private spawn = (cube: number) => spawnDebris(this.world, cube, this.random)

  private step() {
    const world = this.world
    const age = world.ageYears
    world.simTime = ++this.tick / TICKS_PER_SECOND
    updateWeather(world, STEP)
    simulateParticles(world, STEP, this.random)
    if (world.monolith.damage < 1) erode(world.monolith, this.death, world.ageYears, age, this.spawn)
    this.applyRecordedInput()
  }
}

export function createSimulation(config: Partial<WorldConfig> = {}): Simulation {
  return new ErosionSimulation(config)
}
