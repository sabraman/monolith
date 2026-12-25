import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { hash01 } from '../../core/rng'
import type { Simulation, WorldSnapshot } from '../../core/types'

type MonolithMesh = THREE.InstancedMesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>

const { clamp, lerp } = THREE.MathUtils
const obsidian = new THREE.Color().setHex(0x050607, THREE.LinearSRGBColorSpace)
const gray = new THREE.Color().setHex(0x6e7275, THREE.LinearSRGBColorSpace)
const pale = new THREE.Color().setHex(0x9a968e, THREE.LinearSRGBColorSpace)

function createMonolithWriter(count: number) {
  const patina = new Float32Array(count)
  const tone = new Float32Array(count)
  const color = new THREE.Color()
  const matrix = new THREE.Matrix4()
  let previousSeed: number
  let previousAge: number
  let previousRain: number

  return (mesh: MonolithMesh, { monolith, weather, ageYears }: WorldSnapshot) => {
    const { width, height, depth, cubeSize, destruction, seed } = monolith
    const { rain } = weather
    if (previousSeed !== seed) {
      previousSeed = seed
      for (let id = 0; id < count; id++) {
        tone[id] = 0.94 + 0.12 * hash01(id * 5.27 + seed)
        patina[id] = hash01(id * 43.1 + seed)
      }
    } else if (previousAge === ageYears && previousRain === rain) {
      return
    }
    previousAge = ageYears
    previousRain = rain

    const worn = clamp(ageYears / 120, 0, 1)
    mesh.material.roughness = lerp(0.24, 0.94, worn ** 0.7)
    mesh.material.metalness = lerp(0.38, 0.04, worn ** 0.65)

    let visible = 0
    for (let column = 0; column < width * depth; column++) {
      const x = (Math.floor(column / depth) - (width - 1) / 2) * cubeSize
      const z = (column % depth - (depth - 1) / 2) * cubeSize
      for (let y = 0; y < height; y++) {
        const id = column * height + y
        const damage = destruction[id]
        const remaining = 1 - damage
        // Erosion proceeds from the top, so all higher cubes are already gone.
        if (remaining <= 0.005) break
        matrix.elements[5] = remaining
        matrix.setPosition(x, (y + remaining * 0.5) * cubeSize, z)
        mesh.setMatrixAt(visible, matrix)

        if (damage === 0) {
          const fade = clamp(worn * 0.38 + patina[id] * 0.14 * worn + rain * 0.08, 0, 0.55)
          color.copy(obsidian).lerp(gray, fade * 0.75).lerp(pale, fade * 0.25)
          color.multiplyScalar(0.92 + 0.14 * tone[id]).multiplyScalar(1 - rain * 0.18)
        } else {
          const fade = clamp(worn * 0.42 + patina[id] * 0.14 + damage * 0.25, 0, 0.78)
          color.copy(obsidian).lerp(gray, fade * 0.72).lerp(pale, fade * 0.32)
          color.multiplyScalar(1 - rain * 0.2)
        }
        mesh.setColorAt(visible, color)
        visible++
      }
    }
    mesh.count = visible
    if (!visible || !mesh.instanceColor) return
    mesh.instanceMatrix.clearUpdateRanges()
    mesh.instanceMatrix.addUpdateRange(0, visible * 16)
    mesh.instanceMatrix.needsUpdate = true
    mesh.instanceColor.clearUpdateRanges()
    mesh.instanceColor.addUpdateRange(0, visible * 3)
    mesh.instanceColor.needsUpdate = true
  }
}

export function Monolith({ simulation }: { simulation: Simulation }) {
  const mesh = useRef<MonolithMesh>(null)
  const { cubeSize, destruction } = simulation.snapshot().monolith
  const write = useMemo(() => createMonolithWriter(destruction.length), [destruction.length])

  useFrame(() => {
    if (mesh.current) write(mesh.current, simulation.snapshot())
  })

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, destruction.length]} frustumCulled={false}>
      <boxGeometry args={[cubeSize, cubeSize, cubeSize]} />
      <meshStandardMaterial roughness={0.24} metalness={0.38} />
    </instancedMesh>
  )
}
