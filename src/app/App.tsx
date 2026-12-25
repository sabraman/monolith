import { useEffect, useMemo } from 'react'
import { createSimulation } from '../game/core/simulation'
import { AudioEngine } from '../game/audio/AudioEngine'
import { GameCanvas } from '../game/render/GameCanvas'
import { ControlsPanel } from '../game/ui/ControlsPanel'
import { Hud } from '../game/ui/Hud'
import { syncFrame, useUiStore } from '../game/state/uiStore'

export function App() {
  const simulation = useMemo(() => createSimulation(), [])
  const audio = useMemo(() => new AudioEngine(), [])
  const quality = useUiStore((state) => state.quality)
  const volume = useUiStore((state) => state.volume)

  useEffect(() => {
    const resume = () => { void audio.resume() }
    window.addEventListener('keydown', resume)
    window.addEventListener('pointerdown', resume, true)
    return () => {
      window.removeEventListener('keydown', resume)
      window.removeEventListener('pointerdown', resume, true)
      audio.dispose()
    }
  }, [audio])

  return (
    <main className="app-shell">
      <GameCanvas simulation={simulation} audio={audio} onFrame={syncFrame} quality={quality} volume={volume} />
      <Hud />
      <ControlsPanel simulation={simulation} />
    </main>
  )
}
