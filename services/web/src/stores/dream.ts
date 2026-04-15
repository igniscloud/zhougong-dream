import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { interpretDream } from '@/api/dream'
import type { HistoryItem, Interpretation, InterpretError } from '@/types/dream'

const MAX_HISTORY = 5
const MAX_CHARS = 1200
const MIN_CHARS = 8

function makeId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export const useDreamStore = defineStore('dream', () => {
  const dreamText = ref('')
  const currentResult = ref<Interpretation | null>(null)
  const currentSource = ref<'minimax' | 'fallback'>('fallback')
  const currentModel = ref('')
  const currentNotice = ref<string | null>(null)
  const history = ref<HistoryItem[]>([])
  const isLoading = ref(false)
  const error = ref<InterpretError | null>(null)
  const copiedState = ref<'idle' | 'success' | 'error'>('idle')
  const historyOpen = ref(false)
  const summaryExpanded = ref(false)

  const charCount = computed(() => dreamText.value.trim().length)
  const canSubmit = computed(() => charCount.value >= MIN_CHARS && charCount.value <= MAX_CHARS && !isLoading.value)
  const view = computed<'input' | 'loading' | 'result' | 'error'>(() => {
    if (isLoading.value) return 'loading'
    if (error.value && !currentResult.value) return 'error'
    if (currentResult.value) return 'result'
    return 'input'
  })

  function setDream(value: string) {
    dreamText.value = value
    error.value = null
  }

  function returnToEdit() {
    currentResult.value = null
    error.value = null
    summaryExpanded.value = false
  }

  async function submit(regenerate = false) {
    if (!canSubmit.value && !regenerate) {
      error.value = {
        ok: false,
        code: 'validation_error',
        message: charCount.value < MIN_CHARS ? '再补充一点梦境细节，会更容易解读。' : `梦境描述最多支持 ${MAX_CHARS} 字。`,
        retryable: false,
      }
      return
    }

    isLoading.value = true
    error.value = null
    copiedState.value = 'idle'

    try {
      const response = await interpretDream(dreamText.value.trim(), regenerate)
      if (response.ok) {
        currentResult.value = response.result
        currentSource.value = response.source
        currentModel.value = response.model
        currentNotice.value = response.notice ?? null
        addHistory({
          id: makeId(),
          dream: dreamText.value.trim(),
          result: response.result,
          source: response.source,
          model: response.model,
          createdAt: Date.now(),
          notice: response.notice ?? null,
        })
      } else {
        error.value = response
        if (response.fallback) {
          currentResult.value = response.fallback
          currentSource.value = 'fallback'
          currentModel.value = 'local-fallback'
          currentNotice.value = response.message
          addHistory({
            id: makeId(),
            dream: dreamText.value.trim(),
            result: response.fallback,
            source: 'fallback',
            model: 'local-fallback',
            createdAt: Date.now(),
            notice: response.message,
          })
        }
      }
    } catch {
      error.value = {
        ok: false,
        code: 'network_error',
        message: '网络连接失败，请检查服务是否已启动后重试。',
        retryable: true,
      }
    } finally {
      isLoading.value = false
    }
  }

  function addHistory(item: HistoryItem) {
    history.value = [item, ...history.value.filter((entry) => entry.dream !== item.dream)].slice(0, MAX_HISTORY)
  }

  function selectHistory(item: HistoryItem) {
    dreamText.value = item.dream
    currentResult.value = item.result
    currentSource.value = item.source
    currentModel.value = item.model
    currentNotice.value = item.notice ?? null
    error.value = null
    summaryExpanded.value = false
    historyOpen.value = false
  }

  async function copyResult() {
    if (!currentResult.value) return
    const text = formatResultForCopy(dreamText.value, currentResult.value)
    try {
      await navigator.clipboard.writeText(text)
      copiedState.value = 'success'
    } catch {
      copiedState.value = 'error'
    }
    window.setTimeout(() => {
      copiedState.value = 'idle'
    }, 1800)
  }

  return {
    dreamText,
    currentResult,
    currentSource,
    currentModel,
    currentNotice,
    history,
    isLoading,
    error,
    copiedState,
    historyOpen,
    summaryExpanded,
    charCount,
    canSubmit,
    view,
    setDream,
    returnToEdit,
    submit,
    selectHistory,
    copyResult,
  }
})

function formatResultForCopy(dream: string, result: Interpretation) {
  return [
    '周公解梦',
    '',
    `你的梦：${dream}`,
    '',
    `梦境概览：${result.overview}`,
    `传统寓意：${result.traditional_meaning}`,
    `情绪线索：${result.emotional_clues}`,
    `现实启发：${result.real_life_inspiration}`,
    `温和提醒：${result.gentle_reminder}`,
    '',
    '解读仅供文化娱乐与自我反思参考。',
  ].join('\n')
}
