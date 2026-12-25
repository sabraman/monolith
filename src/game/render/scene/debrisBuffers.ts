import * as THREE from 'three'
import { hash01 } from '../../core/rng'
import type { ParticleState } from '../../core/types'

const { clamp, lerp } = THREE.MathUtils

// Keep the same subset as particles move through the active list.
function sampled(id: number, fraction: number) {
  return fraction === 1 || (id * 0.618033988749895) % 1 < fraction
}

function fade(life: number, maxLife: number) {
  return 1 - clamp((life - maxLife * 0.55) / (maxLife * 0.45), 0, 1)
}

function upload(buffer: THREE.InterleavedBuffer | THREE.BufferAttribute, length: number) {
  if (length === 0) return
  buffer.clearUpdateRanges()
  buffer.addUpdateRange(0, length)
  buffer.needsUpdate = true
}

function dustPalette(count: number, seed: number) {
  const baseGlyph = new Uint8Array(count)
  const tone = new Float32Array(count)
  const variation = new Float32Array(count)
  const tint = new Float32Array(count * 3)
  const color = new THREE.Color()

  for (let id = 0; id < count; id++) {
    const cube = Math.floor(id / 2)
    const j = id % 2
    const hue = hash01(cube * 29 + j * 11 + seed)
    baseGlyph[id] = Math.floor(hue * 8)
    tone[id] = hash01(cube * 31 + j * 13 + seed)
    variation[id] = hash01(cube * 37 + j * 17 + seed)
    color.setHSL(hue, 0.45, 0.58).toArray(tint, id * 3)
  }
  return { seed, baseGlyph, tone, variation, tint }
}

export function createDustBuffer(count: number) {
  const geometry = new THREE.BufferGeometry()
  const data = new THREE.InterleavedBuffer(new Float32Array(count * 9), 9).setUsage(THREE.DynamicDrawUsage)
  const position = new THREE.InterleavedBufferAttribute(data, 3, 0)
  const alpha = new THREE.InterleavedBufferAttribute(data, 1, 3)
  const glyph = new THREE.InterleavedBufferAttribute(data, 1, 4)
  const size = new THREE.InterleavedBufferAttribute(data, 1, 5)
  const color = new THREE.InterleavedBufferAttribute(data, 3, 6)
  geometry.setAttribute('position', position)
  geometry.setAttribute('aAlpha', alpha)
  geometry.setAttribute('aGlyph', glyph)
  geometry.setAttribute('aSize', size)
  geometry.setAttribute('aColor', color)
  geometry.setDrawRange(0, 0)

  let palette: ReturnType<typeof dustPalette> | undefined

  function update(dust: ParticleState, seed: number, rainbow: boolean, fraction: number) {
    if (palette?.seed !== seed) palette = dustPalette(count, seed)
    const { baseGlyph, tone, variation, tint } = palette
    let visible = 0
    for (let index = 0; index < dust.activeCount; index++) {
      const id = dust.activeIds[index]
      if (!sampled(id, fraction)) continue
      const p = id * 3
      const life = dust.life[id]
      const opacity = 0.92 * fade(life, dust.maxLife[id])
      if (opacity < 0.08) continue
      position.setXYZ(visible, dust.positions[p], dust.positions[p + 1], dust.positions[p + 2])
      alpha.setX(visible, opacity)
      glyph.setX(visible, (baseGlyph[id] + Math.floor(dust.spin[id] * 1.5)) % 8)
      size.setX(visible, 0.055 + 0.05 * variation[id])
      if (rainbow) {
        color.setXYZ(visible, tint[p], tint[p + 1], tint[p + 2])
      } else {
        const m = clamp(life / 28, 0, 1) * 0.7 + variation[id] * 0.3
        color.setXYZ(
          visible,
          lerp(0.08, lerp(0.45, 0.78, tone[id]), m),
          lerp(0.09, lerp(0.46, 0.76, tone[id]), m),
          lerp(0.1, lerp(0.47, 0.72, tone[id]), m),
        )
      }
      visible++
    }
    geometry.setDrawRange(0, visible)
    upload(data, visible * data.stride)
  }

  return { geometry, update }
}

export type ShardMesh = THREE.InstancedMesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>

export function createShardWriter(count: number) {
  const obsidian = new THREE.Color().setHex(0x050607, THREE.LinearSRGBColorSpace)
  const gray = new THREE.Color().setHex(0x6e7275, THREE.LinearSRGBColorSpace)
  const pale = new THREE.Color().setHex(0x9a968e, THREE.LinearSRGBColorSpace)
  const dummy = new THREE.Object3D()
  const color = new THREE.Color()
  const h1 = new Float32Array(count)
  const h2 = new Float32Array(count)
  for (let id = 0; id < count; id++) {
    const cube = Math.floor(id / 2)
    const j = id % 2
    h1[id] = hash01(cube * 17 + j * 31 + 1)
    h2[id] = hash01(cube * 19 + j * 37 + 2)
  }

  return (mesh: ShardMesh, shards: ParticleState, age: number, fraction: number) => {
    const worn = clamp(age / 120, 0, 1)
    mesh.material.roughness = lerp(0.55, 0.96, worn)
    let visible = 0
    for (let index = 0; index < shards.activeCount; index++) {
      const id = shards.activeIds[index]
      if (!sampled(id, fraction)) continue
      const a = h1[id]
      const b = h2[id]
      const spin = shards.spin[id]
      dummy.position.fromArray(shards.positions, id * 3)
      dummy.rotation.set(a * 3.14 + spin * (a - 0.5) * 6, b * 3.14 + spin * (b - 0.5) * 5, spin * 2)
      dummy.scale.setScalar((0.45 + 0.55 * b) * fade(shards.life[id], shards.maxLife[id]))
      dummy.updateMatrix()
      mesh.setMatrixAt(visible, dummy.matrix)
      color.copy(obsidian).lerp(gray, 0.45 + 0.35 * a + worn * 0.2).lerp(pale, 0.3 * b)
      mesh.setColorAt(visible, color)
      visible++
    }
    mesh.count = visible
    upload(mesh.instanceMatrix, visible * 16)
    if (mesh.instanceColor) upload(mesh.instanceColor, visible * 3)
  }
}
