import type { WeatherState, WorldSnapshot } from './types'

const length = Math.hypot(1, 0.28)
export const WIND_DIRECTION = { x: 1 / length, z: 0.28 / length }

export const DEFAULT_WEATHER: WeatherState = {
  wind: 0.2, rain: 0, clouds: 0.5, fog: 0.35, snow: 0,
  dustPersistence: 0.6, cursorForce: 1, rainbowDust: false,
}

export function updateWeather(world: WorldSnapshot, dt: number) {
  world.cloudTime += dt * (0.008 + world.wind * 0.08)
  world.gustPhase += dt * 1.35
  world.wind += (world.weather.wind - world.wind) * Math.min(1, dt * 0.8)
  const phase = world.gustPhase
  world.windGust = world.wind * (0.75 + 0.25 * Math.sin(phase) + 0.15 * Math.sin(phase * 2.37))
  world.drift += dt * world.windGust
  world.ageYears = Math.min(480, world.ageYears + dt * (1 + world.wind * 0.7))

  const { snow } = world.weather
  if (snow > 0) {
    if (world.ice < 1) world.ice = Math.min(1, world.ice + dt * snow / 10)
    else world.snowCover = Math.min(1, world.snowCover + dt * snow / 25)
  } else if (world.snowCover > 0) {
    world.snowCover = Math.max(0, world.snowCover - dt / 20)
  } else {
    world.ice = Math.max(0, world.ice - dt / 20)
  }
}
