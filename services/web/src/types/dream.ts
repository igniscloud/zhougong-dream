export type Interpretation = {
  overview: string
  traditional_meaning: string
  emotional_clues: string
  real_life_inspiration: string
  gentle_reminder: string
}

export type InterpretSuccess = {
  ok: true
  source: 'minimax' | 'fallback'
  model: string
  notice?: string | null
  result: Interpretation
}

export type InterpretError = {
  ok: false
  code: string
  message: string
  retryable: boolean
  fallback?: Interpretation | null
}

export type InterpretResponse = InterpretSuccess | InterpretError

export type HistoryItem = {
  id: string
  dream: string
  result: Interpretation
  source: 'minimax' | 'fallback'
  model: string
  createdAt: number
  notice?: string | null
}
