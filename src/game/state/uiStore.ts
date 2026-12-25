import { create } from 'zustand'
import { defaultScenario } from '../content/scenarios'
import type { SimulationFrame, WeatherState, WorldSnapshot } from '../core/types'
import { DEFAULT_WEATHER } from '../core/weather'
import type { QualityTier } from '../render/quality'

interface UiState {
  seed: number
  timeScale: number
  paused: boolean
  weather: WeatherState
  elapsedMonths: number
  damagePercent: number
  volume: number
  quality: QualityTier
}

export const useUiStore = create<UiState>(() => ({
  seed: defaultScenario.seed,
  timeScale: 1,
  paused: false,
  weather: DEFAULT_WEATHER,
  elapsedMonths: 0,
  damagePercent: 0,
  volume: 0.5,
  quality: window.innerWidth < 600 ? 'balanced' : 'high',
}))

// Keep the panel in sync when a recorded weather change is crossed in either direction.
export function syncUi({ weather, paused, timeScale, monolith, simTime }: WorldSnapshot) {
  const { seed } = monolith
  const damagePercent = Math.round(monolith.damage * 100)
  const elapsedMonths = Math.floor(simTime * 12)
  const last = useUiStore.getState()
  if (last.elapsedMonths !== elapsedMonths || last.damagePercent !== damagePercent ||
      last.weather !== weather || last.paused !== paused || last.timeScale !== timeScale || last.seed !== seed) {
    useUiStore.setState({ weather, paused, timeScale, seed, elapsedMonths, damagePercent })
  }
}

export function syncFrame(frame: SimulationFrame) {
  syncUi(frame.world)
}
