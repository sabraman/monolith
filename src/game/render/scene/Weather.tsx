import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { SeededRandom } from '../../core/rng'
import type { Simulation } from '../../core/types'
import { WIND_DIRECTION } from '../../core/weather'
import { qualitySettings, type QualityTier } from '../quality'

interface WeatherProps {
  simulation: Simulation
  quality: QualityTier
}

const RAIN_COUNT = 5000
const SNOW_COUNT = 6000
const snowColor = new THREE.Color().setHex(0xe8edf2, THREE.LinearSRGBColorSpace)

const rainVertex = /* glsl */ `
  attribute float end;
  uniform float T, windGust;
  uniform vec2 windDir;

  void main() {
    vec3 p = position;
    float gust = 0.7 + 0.3 * sin(T * 1.1 + p.z * 0.2);
    float w = windGust * gust;
    p.y = mod(p.y - T * 9.0, 14.0) + end * 0.3;
    p.xz += windDir * (p.y - 7.0) * w * 0.45;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`

const rainFragment = /* glsl */ `
  void main() { gl_FragColor = vec4(0.82, 0.86, 0.9, 0.3); }
`

const snowVertex = /* glsl */ `
  uniform float T, windGust, px, drift;
  uniform vec2 windDir;

  void main() {
    vec3 p = position;
    float gust = 0.65 + 0.35 * sin(T * 0.8 + p.x * 0.35);
    p.y = mod(p.y - T * (0.8 + fract(p.x * 7.0) * 0.5), 12.0);
    vec2 move = windDir * (drift * gust * 3.2)
      + vec2(sin(T + p.z * 3.0) * 0.25, cos(T * 0.8 + p.x * 2.5) * 0.2);
    p.xz = mod(p.xz + move + 15.0, 30.0) - 15.0;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = px * 0.035 / -mv.z;
  }
`

const snowFragment = /* glsl */ `
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    gl_FragColor = vec4(0.95, 0.97, 1.0, 0.8 * (1.0 - d * 2.0) + 0.1);
  }
`

function seedPositions(seed: number, drops: Float32Array, flakes: Float32Array) {
  const random = new SeededRandom(Math.round(seed * 1000))
  for (let i = 0; i < drops.length; i += 6) {
    // Both endpoints wrap together. The shader offsets only the tip after wrapping.
    drops[i] = drops[i + 3] = random.range(-18, 18)
    drops[i + 1] = drops[i + 4] = random.range(0, 14)
    drops[i + 2] = drops[i + 5] = random.range(-18, 18)
  }
  for (let i = 0; i < flakes.length; i += 3) {
    flakes[i] = random.range(-15, 15)
    flakes[i + 1] = random.range(0, 12)
    flakes[i + 2] = random.range(-15, 15)
  }
}

export function Weather({ simulation, quality }: WeatherProps) {
  const rain = useRef<THREE.BufferGeometry>(null)
  const snow = useRef<THREE.BufferGeometry>(null)
  const seed = useRef<number | null>(null)
  const drops = useMemo(() => new Float32Array(RAIN_COUNT * 6), [])
  const ends = useMemo(() => Float32Array.from({ length: RAIN_COUNT * 2 }, (_, i) => i % 2), [])
  const flakes = useMemo(() => new Float32Array(SNOW_COUNT * 3), [])
  const materialParams = useMemo(() => ({
    transparent: true,
    depthWrite: false,
    uniforms: {
      T: { value: 0 },
      windGust: { value: 0 },
      windDir: { value: new THREE.Vector2(WIND_DIRECTION.x, WIND_DIRECTION.z) },
      px: { value: 1 },
      drift: { value: 0 },
    },
  }), [])

  useFrame(({ gl, camera }) => {
    if (!rain.current || !snow.current) return
    const world = simulation.snapshot()
    if (seed.current !== world.monolith.seed) {
      seed.current = world.monolith.seed
      seedPositions(seed.current, drops, flakes)
      rain.current.attributes.position.needsUpdate = true
      snow.current.attributes.position.needsUpdate = true
    }

    const { uniforms } = materialParams
    uniforms.T.value = world.simTime
    uniforms.windGust.value = world.windGust
    uniforms.drift.value = world.drift
    uniforms.px.value = gl.domElement.height * camera.projectionMatrix.elements[5] / 2

    const scale = qualitySettings[quality].particleScale
    rain.current.setDrawRange(0, Math.floor(RAIN_COUNT * scale * world.weather.rain) * 2)
    snow.current.setDrawRange(0, Math.floor(SNOW_COUNT * scale * world.weather.snow))
  })

  return (
    <>
      <lineSegments frustumCulled={false}>
        <bufferGeometry ref={rain}>
          <bufferAttribute attach="attributes-position" args={[drops, 3]} />
          <bufferAttribute attach="attributes-end" args={[ends, 1]} />
        </bufferGeometry>
        <shaderMaterial args={[materialParams]} vertexShader={rainVertex} fragmentShader={rainFragment} />
      </lineSegments>
      <points frustumCulled={false}>
        <bufferGeometry ref={snow}>
          <bufferAttribute attach="attributes-position" args={[flakes, 3]} />
        </bufferGeometry>
        <shaderMaterial args={[materialParams]} vertexShader={snowVertex} fragmentShader={snowFragment} />
      </points>
      <SnowCaps simulation={simulation} />
    </>
  )
}

function SnowCaps({ simulation }: Pick<WeatherProps, 'simulation'>) {
  const { width, depth, cubeSize } = simulation.snapshot().monolith
  const caps = useRef<THREE.InstancedMesh>(null)
  const matrix = useMemo(() => new THREE.Matrix4(), [])

  useFrame(() => {
    const mesh = caps.current
    if (!mesh) return
    const { snowCover, monolith } = simulation.snapshot()
    mesh.visible = snowCover > 0.002
    if (!mesh.visible) return

    let count = 0
    for (let column = 0; column < monolith.tops.length; column++) {
      const top = monolith.tops[column]
      const thickness = snowCover * (0.07 + 0.05 * Math.abs(Math.sin(column * 7.3)))
      if (top <= 0 || thickness <= 0.001) continue
      matrix.makeScale(1, thickness, 1).setPosition(
        (Math.floor(column / depth) - (width - 1) / 2) * cubeSize,
        top + thickness / 2,
        (column % depth - (depth - 1) / 2) * cubeSize,
      )
      mesh.setMatrixAt(count++, matrix)
    }
    mesh.count = count
    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh ref={caps} args={[undefined, undefined, width * depth]} frustumCulled={false}>
      <boxGeometry args={[cubeSize, 1, cubeSize]} />
      <meshLambertMaterial color={snowColor} />
    </instancedMesh>
  )
}
