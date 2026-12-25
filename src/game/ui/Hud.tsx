import { useUiStore } from '../state/uiStore'

function yearsWord(n: number) {
  if (n % 10 === 1 && n % 100 !== 11) return 'год'
  if (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) return 'года'
  return 'лет'
}

export function Hud() {
  const elapsed = useUiStore((state) => state.elapsedMonths)
  const years = Math.floor(elapsed / 12)
  return <div className="game-hud">Прошло {years} {yearsWord(years)} {elapsed % 12} мес.</div>
}
