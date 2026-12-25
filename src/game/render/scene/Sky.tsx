import { useMemo } from 'react'
import { BackSide } from 'three'
import type { Environment } from '../materials/environment'
import noise from '../shaders/noise.glsl?raw'
import vertexShader from '../shaders/sky.vert.glsl?raw'
import fragment from '../shaders/sky.frag.glsl?raw'

export function Sky({ uniforms }: { uniforms: Environment }) {
  const options = useMemo(() => ({
    side: BackSide, depthWrite: false, uniforms,
    vertexShader, fragmentShader: noise + fragment,
  }), [uniforms])
  return (
    <mesh>
      <sphereGeometry args={[900, 48, 24]} />
      <shaderMaterial args={[options]} />
    </mesh>
  )
}
