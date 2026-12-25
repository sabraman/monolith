import { Color, Vector2 } from 'three'
import { WIND_DIRECTION } from '../../core/weather'
import type { WorldSnapshot } from '../../core/types'

export function environmentUniforms() {
  return {
    horizon: { value: new Color() },
    windDir: { value: new Vector2(WIND_DIRECTION.x, WIND_DIRECTION.z) },
    fog: { value: 0 },
    rain: { value: 0 },
    clouds: { value: 0 },
    cloudT: { value: 0 },
    T: { value: 0 },
    windGust: { value: 0 },
    ice: { value: 0 },
    cover: { value: 0 },
  }
}

export type Environment = ReturnType<typeof environmentUniforms>

export function updateEnvironment(u: Environment, world: WorldSnapshot) {
  const { rain, fog, clouds } = world.weather
  u.horizon.value.setRGB(0.72, 0.755, 0.77).multiplyScalar(1 - rain * 0.4)
  u.fog.value = fog
  u.rain.value = rain
  u.clouds.value = clouds
  u.cloudT.value = world.cloudTime
  u.T.value = world.simTime
  u.windGust.value = world.windGust
  u.ice.value = world.ice
  u.cover.value = world.snowCover
}
