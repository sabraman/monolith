import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import type { SimulationFrame } from '../../core/types'
import type { Environment } from '../materials/environment'
import { createWater } from '../materials/waterMaterial'
import { reflectionResolution, type QualityTier } from '../quality'

interface WaterProps {
  uniforms: Environment
  frameRef: RefObject<SimulationFrame | null>
  quality: QualityTier
}

export function Water({ uniforms, frameRef, quality }: WaterProps) {
  const { mirror, rings, realT } = useMemo(
    () => createWater(uniforms, reflectionResolution[quality]), [uniforms, quality],
  )
  const cursor = useRef(0)

  useEffect(() => () => {
    mirror.geometry.dispose()
    mirror.dispose()
  }, [mirror])

  useFrame((_, dt) => {
    // Surface touches fade in real time, even when the world is frozen or rewinding.
    realT.value += Math.min(dt, 0.05)
    if (!frameRef.current) return
    for (const event of frameRef.current.events) {
      if (event.type === 'clear-ripples') {
        rings.forEach((ring) => ring.set(999, 999, -100, 0))
        cursor.current = 0
      } else {
        rings[cursor.current].set(event.x, event.z, realT.value, event.strength)
        cursor.current = (cursor.current + 1) % rings.length
      }
    }
  })

  return <primitive object={mirror} />
}
