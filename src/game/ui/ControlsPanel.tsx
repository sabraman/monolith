import { useState } from 'react'
import { scenarios } from '../content/scenarios'
import type { GameCommand, Simulation, WeatherState } from '../core/types'
import { hasSave, loadGame, saveGame } from '../persistence/saveSchema'
import type { QualityTier } from '../render/quality'
import { syncUi, useUiStore } from '../state/uiStore'

interface SliderProps {
  label: string
  value: number
  min?: number
  max?: number
  step?: number
  onChange: (value: number) => void
}

function Slider({ label, value, min = 0, max = 1, step = 0.01, onChange }: SliderProps) {
  return (
    <label>
      {label}
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={(event) => onChange(event.target.valueAsNumber)} />
    </label>
  )
}

// Keep a stop zone in the centre and fine control at slow speeds.
function speedFromSlider(value: number) {
  return Math.sign(value) * 8 * (Math.max(0, Math.abs(value) - 0.08) / 0.92) ** 2
}

function sliderFromSpeed(speed: number) {
  return Math.sign(speed) * (0.08 + 0.92 * Math.sqrt(Math.abs(speed) / 8))
}

function SessionOptions({ simulation }: { simulation: Simulation }) {
  const seed = useUiStore((state) => state.seed)
  const damage = useUiStore((state) => state.damagePercent)
  const quality = useUiStore((state) => state.quality)
  const [canLoad, setCanLoad] = useState(hasSave)
  const [status, setStatus] = useState('')

  function save() {
    const success = saveGame(simulation)
    if (success) setCanLoad(true)
    setStatus(success ? 'Игра сохранена' : 'Не удалось сохранить игру')
  }

  function load() {
    const success = loadGame(simulation)
    if (success) syncUi(simulation.snapshot())
    setStatus(success ? 'Игра загружена' : 'Не удалось загрузить игру')
  }

  function startScenario(nextSeed: number) {
    simulation.reset(nextSeed)
    syncUi(simulation.snapshot())
    setStatus('')
  }

  return (
    <details className="options">
      <summary>Игра и настройки</summary>
      <p>Монолит разрушен на {damage}%</p>
      <label>Сценарий
        <select value={seed} onChange={(event) => startScenario(Number(event.target.value))}>
          {scenarios.map((scenario) => <option key={scenario.id} value={scenario.seed}>{scenario.title}</option>)}
        </select>
      </label>
      <label>Качество
        <select value={quality} onChange={(event) => useUiStore.setState({ quality: event.target.value as QualityTier })}>
          <option value="low">Низкое</option>
          <option value="balanced">Среднее</option>
          <option value="high">Высокое</option>
        </select>
      </label>
      <button onClick={save}>Сохранить</button>
      <button disabled={!canLoad} onClick={load}>Загрузить</button>
      <div role="status">{status}</div>
    </details>
  )
}

export function ControlsPanel({ simulation }: { simulation: Simulation }) {
  const timeScale = useUiStore((state) => state.timeScale)
  const paused = useUiStore((state) => state.paused)
  const weather = useUiStore((state) => state.weather)
  const volume = useUiStore((state) => state.volume)
  const speed = paused ? 0 : timeScale
  const speedText = speed ? (speed > 0 ? '+' : '−') + Math.abs(speed).toFixed(1) + '×' : 'стоит'
  const [open, setOpen] = useState(() => window.innerWidth >= 600)

  function send(command: GameCommand) {
    simulation.dispatch(command)
    syncUi(simulation.snapshot())
  }

  function updateWeather(patch: Partial<WeatherState>) {
    send({ type: 'set-weather', weather: patch })
  }

  function play(value: number) {
    simulation.dispatch({ type: 'pause', value: false })
    send({ type: 'set-time-scale', value })
  }

  function restart() {
    simulation.reset()
    updateWeather(weather)
    play(1)
  }

  return (
    <details className="controls-panel" open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Тихая вода</summary>
      <Slider label={'Время ' + speedText} value={sliderFromSpeed(timeScale)} min={-1} step={0.005}
        onChange={(value) => play(speedFromSlider(value))} />
      <button onClick={() => play(-1)}>−1×</button>
      <button onClick={() => play(0)}>0</button>
      <button onClick={() => play(1)}>+1×</button>
      <Slider label="Ветер" value={weather.wind} onChange={(wind) => updateWeather({ wind })} />
      <Slider label="Дождь" value={weather.rain} onChange={(rain) => updateWeather({ rain })} />
      <Slider label="Облака" value={weather.clouds} onChange={(clouds) => updateWeather({ clouds })} />
      <Slider label="Туман" value={weather.fog} onChange={(fog) => updateWeather({ fog })} />
      <Slider label="Снег" value={weather.snow} onChange={(snow) => updateWeather({ snow })} />
      <Slider label="Стойкость пыли" value={weather.dustPersistence}
        onChange={(dustPersistence) => updateWeather({ dustPersistence })} />
      <Slider label="Сила курсора" max={2} step={0.05} value={weather.cursorForce}
        onChange={(cursorForce) => updateWeather({ cursorForce })} />
      <label>
        <input type="checkbox" checked={weather.rainbowDust}
          onChange={(event) => updateWeather({ rainbowDust: event.target.checked })} />
        Радужный прах
      </label>
      <Slider label="Громкость" value={volume} onChange={(value) => useUiStore.setState({ volume: value })} />
      <button onClick={() => send({ type: 'pause', value: !paused })}>{paused ? 'Продолжить' : 'Пауза'}</button>
      <button onClick={restart}>Начать заново</button>
      <SessionOptions simulation={simulation} />
    </details>
  )
}
