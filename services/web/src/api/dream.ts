import type { InterpretResponse } from '@/types/dream'

export async function interpretDream(dream: string, regenerate = false): Promise<InterpretResponse> {
  const response = await fetch('/api/interpret', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify({ dream, regenerate }),
  })

  const data = (await response.json().catch(() => null)) as InterpretResponse | null
  if (!data) {
    return {
      ok: false,
      code: 'invalid_response',
      message: '服务返回内容无法读取，请稍后重试。',
      retryable: true,
    }
  }

  if (!response.ok && data.ok !== false) {
    return {
      ok: false,
      code: 'http_error',
      message: `服务暂时不可用（HTTP ${response.status}）。`,
      retryable: true,
    }
  }

  return data
}
