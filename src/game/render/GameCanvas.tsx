import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { Simulation, SimulationFrame } from '../core/types'
import type { AudioEngine } from '../audio/AudioEngine'
import { WorldInput } from '../input/WorldInput'
import { environmentUniforms, updateEnvironment } from './materials/environment'
import { Debris } from './scene/Debris'
import { Monolith } from './scene/Monolith'
import { Sky } from './scene/Sky'
import { Water } from './scene/Water'
import { Weather } from './scene/Weather'
import { qualitySettings, type QualityTier } from './quality'

interface GameCanvasProps {
  simulation: Simulation
  audio: AudioEngine
  onFrame: (frame: SimulationFrame) => void
  quality: QualityTier
  volume: number
}

// The original r147 scene used linear hex values and legacy light intensities.
const skyLight = new THREE.Color().setHex(0xdde6ee, THREE.LinearSRGBColorSpace)
const groundLight = new THREE.Color().setHex(0x33383a, THREE.LinearSRGBColorSpace)
const sunlight = new THREE.Color().setHex(0xfff1dd, THREE.LinearSRGBColorSpace)

function GameScene({ simulation, audio, onFrame, quality, volume }: GameCanvasProps) {
  const frameRef = useRef<SimulationFrame | null>(null)
  const uniforms = useMemo(environmentUniforms, [])
  const sun = useRef<THREE.DirectionalLight>(null)
  const hemi = useRef<THREE.HemisphereLight>(null)

  // Controls and input run first. Every draw callback sees the same simulation tick.
  useFrame(({ scene }, dt) => {
    const frame = simulation.advance(Math.min(dt, 0.05))
    frameRef.current = frame
    const { world } = frame
    const { rain, fog } = world.weather
    updateEnvironment(uniforms, world)
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(uniforms.horizon.value)
      scene.fog.density = 0.003 + fog * 0.03
    }
    if (sun.current) sun.current.intensity = Math.PI * 0.7 * (1 - rain * 0.7)
    if (hemi.current) hemi.current.intensity = Math.PI * (0.9 - rain * 0.3)
    const stopped = world.paused || (world.simTime === 0 && world.timeScale < 0)
    audio.update({ speed: stopped ? 0 : world.timeScale, rain, wind: world.wind, volume })
    onFrame(frame)
  }, -0.5)

  return (
    <>
      <fogExp2 attach="fog" args={[0xbfc8cc, 0.02]} />
      <hemisphereLight ref={hemi} args={[skyLight, groundLight]} />
      <directionalLight ref={sun} position={[-6, 8, 5]} color={sunlight} />
      <Sky uniforms={uniforms} />
      <Water uniforms={uniforms} frameRef={frameRef} quality={quality} />
      <Monolith simulation={simulation} />
      <Debris simulation={simulation} quality={quality} />
      <Weather simulation={simulation} quality={quality} />
      <WorldInput simulation={simulation} />
      <OrbitControls
        makeDefault
        enablePan={false}
        enableDamping
        minDistance={4}
        maxDistance={40}
        maxPolarAngle={Math.PI * 0.52}
        target={[0, 2.2, 0]}
      />
    </>
  )
}

export function GameCanvas(props: GameCanvasProps) {
  return (
    <Canvas
      flat linear
      camera={{ position: [7, 2.6, 11], fov: 50, near: 0.1, far: 2000 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      dpr={[1, qualitySettings[props.quality].dpr]}
    >
      <GameScene {...props} />
    </Canvas>
  )
}
