import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { Simulation } from '../../core/types'
import { qualitySettings, type QualityTier } from '../quality'
import { createDustBuffer, createShardWriter, type ShardMesh } from './debrisBuffers'

interface DebrisProps {
  simulation: Simulation
  quality: QualityTier
}

const dustVertex = /* glsl */ `
  attribute float aAlpha, aGlyph, aSize;
  attribute vec3 aColor;
  uniform float px;
  varying vec3 vColor;
  varying float vAlpha, vGlyph;
  void main() {
    vColor = aColor;
    vAlpha = aAlpha;
    vGlyph = aGlyph;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aAlpha > 0.01 ? max(1.0, px * aSize / max(-mv.z, 0.2)) : 0.0;
  }
`

const dustFragment = /* glsl */ `
  uniform sampler2D map;
  varying vec3 vColor;
  varying float vAlpha, vGlyph;
  void main() {
    float m = texture2D(map, vec2((vGlyph + gl_PointCoord.x) / 8.0, 1.0 - gl_PointCoord.y)).a * vAlpha;
    if (m < 0.08) discard;
    gl_FragColor = vec4(vColor, m);
  }
`

function createGlyphTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 64
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Cannot create dust glyph atlas')
  context.fillStyle = '#fff'
  context.font = 'bold 52px monospace'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  const glyphs = '#@%&*+:~'
  for (let i = 0; i < glyphs.length; i++) context.fillText(glyphs[i], i * 64 + 32, 34)
  return new THREE.CanvasTexture(canvas)
}

export function Debris({ simulation, quality }: DebrisProps) {
  const { dust, shards, monolith } = simulation.snapshot()
  const size = monolith.cubeSize
  const particles = useMemo(() => createDustBuffer(dust.count), [dust.count])
  const writeShards = useMemo(() => createShardWriter(shards.count), [shards.count])
  const shardMesh = useRef<ShardMesh>(null)
  const materialParams = useMemo(() => ({
    uniforms: { map: { value: createGlyphTexture() }, px: { value: 1 } },
    vertexShader: dustVertex,
    fragmentShader: dustFragment,
    transparent: true,
    depthWrite: false,
  }), [])

  useEffect(() => () => particles.geometry.dispose(), [particles])
  useEffect(() => () => materialParams.uniforms.map.value.dispose(), [materialParams])

  useFrame(({ gl, camera }) => {
    const world = simulation.snapshot()
    const fraction = qualitySettings[quality].particleScale
    materialParams.uniforms.px.value = gl.domElement.height * camera.projectionMatrix.elements[5] / 2
    particles.update(world.dust, world.monolith.seed, world.weather.rainbowDust, fraction)
    if (shardMesh.current) writeShards(shardMesh.current, world.shards, world.ageYears, fraction)
  })

  return (
    <>
      <points geometry={particles.geometry} frustumCulled={false}>
        <shaderMaterial args={[materialParams]} />
      </points>
      <instancedMesh ref={shardMesh} args={[undefined, undefined, shards.count]} frustumCulled={false}>
        <boxGeometry args={[size * 0.24, size * 0.18, size * 0.24]} />
        <meshStandardMaterial roughness={0.78} metalness={0.06} />
      </instancedMesh>
    </>
  )
}
