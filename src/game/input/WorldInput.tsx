import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { Plane, Raycaster, Vector2, Vector3 } from 'three'
import type { Simulation } from '../core/types'

export function WorldInput({ simulation }: { simulation: Simulation }) {
  const { gl, camera } = useThree()
  const step = useRef<(dt: number) => void>(null)
  useFrame((_, dt) => step.current?.(Math.min(dt, 0.05)), -0.75)

  useEffect(() => {
    const canvas = gl.domElement
    const pointer = new Vector2()
    const previous = new Vector2()
    const move = new Vector2()
    const down = new Vector2()
    const raycaster = new Raycaster()
    const plane = new Plane(new Vector3(0, 1, 0))
    const hit = new Vector3()
    const lastHit = new Vector3(999, 0, 999)
    const right = new Vector3()
    const up = new Vector3()
    let lastRipple = -10
    let time = 0
    let burst = false

    function position(event: PointerEvent) {
      const rect = canvas.getBoundingClientRect()
      pointer.set(2 * (event.clientX - rect.left) / rect.width - 1, 1 - 2 * (event.clientY - rect.top) / rect.height)
    }

    function ripple(pulse: boolean) {
      raycaster.setFromCamera(pointer, camera)
      if (!raycaster.ray.intersectPlane(plane, hit) || hit.length() >= 45) return
      if (!pulse && (time - lastRipple <= 0.14 || lastHit.distanceTo(hit) <= 0.55)) return
      simulation.dispatch({ type: 'cursor-ripple', x: hit.x, z: hit.z, strength: pulse ? 1 : 0.55 })
      lastHit.copy(hit)
      lastRipple = time
    }

    function onMove(event: PointerEvent) {
      previous.copy(pointer)
      position(event)
      if (!event.buttons) move.add(pointer).sub(previous)
      ripple(false)
    }

    function onDown(event: PointerEvent) {
      down.set(event.clientX, event.clientY)
      position(event)
      ripple(true)
    }

    function onUp(event: PointerEvent) {
      if (Math.hypot(event.clientX - down.x, event.clientY - down.y) > 6) return
      position(event)
      burst = true
    }

    step.current = (dt) => {
      time += dt
      move.clampLength(0, 0.25)
      const length = move.length()
      if (burst || length > 0.001) {
        raycaster.setFromCamera(pointer, camera)
        right.setFromMatrixColumn(camera.matrixWorld, 0)
        up.setFromMatrixColumn(camera.matrixWorld, 1)
        const push = right.multiplyScalar(14 * move.x).addScaledVector(up, 14 * move.y)
        push.y += length * 5
        simulation.dispatch({
          type: 'cursor-impulse', burst, push: push.toArray(),
          origin: raycaster.ray.origin.toArray(), direction: raycaster.ray.direction.toArray(),
        })
      }
      move.set(0, 0)
      burst = false
    }

    canvas.addEventListener('pointermove', onMove)
    canvas.addEventListener('pointerdown', onDown)
    canvas.addEventListener('pointerup', onUp)
    return () => {
      step.current = null
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointerup', onUp)
    }
  }, [gl, camera, simulation])

  return null
}
