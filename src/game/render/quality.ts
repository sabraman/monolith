export type QualityTier = 'low' | 'balanced' | 'high'

export const qualitySettings: Record<QualityTier, { dpr: number; particleScale: number }> = {
  low: { dpr: 1, particleScale: 0.45 },
  balanced: { dpr: 1.25, particleScale: 0.72 },
  high: { dpr: 1.5, particleScale: 1 },
}

export const reflectionResolution: Record<QualityTier, number> = {
  low: 256,
  balanced: 512,
  high: 1024,
}
