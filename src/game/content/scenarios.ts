export interface ScenarioDefinition {
  id: string
  title: string
  description: string
  seed: number
  targetAge: number
  targetDestruction: number
}

export const scenarios: ScenarioDefinition[] = [
  {
    id: 'quiet-water',
    title: 'Тихая вода',
    description: 'Наблюдай, как время, ветер и вода меняют монолит.',
    seed: 37.42,
    targetAge: 120,
    targetDestruction: 0.62,
  },
  {
    id: 'first-frost',
    title: 'Первый лёд',
    description: 'Доведи поверхность до зимы и сохрани остаток формы.',
    seed: 91.17,
    targetAge: 80,
    targetDestruction: 0.42,
  },
]

export const defaultScenario = scenarios[0]
