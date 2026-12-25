import { CircleGeometry, ShaderMaterial, Vector4 } from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import type { Environment } from './environment'
import noise from '../shaders/noise.glsl?raw'
import vertexShader from '../shaders/water.vert.glsl?raw'
import fragment from '../shaders/water.frag.glsl?raw'

const RING_COUNT = 8

export function createWater(uniforms: Environment, resolution: number) {
  const geometry = new CircleGeometry(850, 96)
  const mirror = new Reflector(geometry, {
    textureWidth: resolution,
    textureHeight: resolution,
    clipBias: 0.003,
    shader: {
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
      vertexShader,
      fragmentShader: noise + fragment,
    },
  })
  const material = mirror.material
  if (!(material instanceof ShaderMaterial)) throw new Error('Reflector requires a shader material')
  // Reflector clones its input uniforms. Bind the sky and water to the same values afterwards.
  const rings = Array.from({ length: RING_COUNT }, () => new Vector4(999, 999, -100, 0))
  const realT = { value: 0 }
  material.defines.MAX_RIPPLES = RING_COUNT
  Object.assign(material.uniforms, uniforms, { realT, uRipples: { value: rings } })
  mirror.rotation.x = -Math.PI / 2
  return { mirror, rings, realT }
}
