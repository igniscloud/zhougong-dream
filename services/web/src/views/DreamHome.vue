<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useDreamStore } from '@/stores/dream'

type SectionKey = 'overview' | 'traditional_meaning' | 'emotional_clues' | 'real_life_inspiration' | 'gentle_reminder'

const { t } = useI18n()
const store = useDreamStore()
const inputRef = ref<HTMLTextAreaElement | null>(null)
const justFilledExample = ref(false)

const examples = [
  {
    label: '梦见掉牙',
    text: '我梦见自己照镜子时掉了一颗牙，周围没有人，但心里很慌，醒来后还觉得不踏实。',
  },
  {
    label: '梦见老屋',
    text: '我梦见回到小时候住过的老屋，屋里很安静，桌上放着旧茶杯，我像是在找一个很久没见的人。',
  },
  {
    label: '梦见在水边走',
    text: '我梦见自己沿着一条很长的河边走，天快亮了，水很平静，但我一直担心赶不上什么事情。',
  },
]

const sections: Array<{ key: SectionKey; title: string }> = [
  { key: 'overview', title: '梦境概览' },
  { key: 'traditional_meaning', title: '传统寓意' },
  { key: 'emotional_clues', title: '情绪线索' },
  { key: 'real_life_inspiration', title: '现实启发' },
  { key: 'gentle_reminder', title: '温和提醒' },
]

const summaryText = computed(() => {
  const text = store.dreamText.trim()
  if (store.summaryExpanded || text.length <= 120) return text
  return `${text.slice(0, 120)}...`
})

const charHintClass = computed(() => {
  if (store.charCount > 1050) return 'text-[#B7791F]'
  if (store.charCount > 0 && store.charCount < 8) return 'text-[#B7791F]'
  return 'text-[#8A7967]'
})

function iconPath(name: 'history' | 'copy' | 'refresh' | 'back' | 'close' | 'spark' | 'edit') {
  const icons = {
    history: 'M12 8v5l3 2m6-3a9 9 0 1 1-3.2-6.9M21 3v5h-5',
    copy: 'M9 9h10v12H9z M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1',
    refresh: 'M21 12a9 9 0 0 1-15.4 6.4M3 12A9 9 0 0 1 18.4 5.6M3 18v-6h6M21 6v6h-6',
    back: 'M19 12H5m6-6-6 6 6 6',
    close: 'M18 6 6 18M6 6l12 12',
    spark: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z',
    edit: 'M12 20h9 M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4 11.5-11.5z',
  }
  return icons[name]
}

function fillExample(text: string) {
  store.setDream(text)
  justFilledExample.value = true
  window.setTimeout(() => {
    justFilledExample.value = false
  }, 1800)
  nextTick(() => inputRef.value?.focus())
}

function submit() {
  store.submit(false)
}

function regenerate() {
  store.submit(true)
}
</script>

<template>
  <div class="min-h-screen overflow-x-hidden bg-[#17202B] text-[#1F2933]">
    <div class="fixed inset-0 pointer-events-none bg-[radial-gradient(circle_at_18%_8%,rgba(217,183,110,0.18),transparent_24%),linear-gradient(135deg,#17202B_0%,#223047_54%,#1C2F34_100%)]"></div>
    <div class="relative mx-auto flex min-h-screen w-full max-w-[1120px] flex-col px-4 py-4 sm:px-6 lg:px-8">
      <header class="flex min-h-14 items-center justify-between gap-4 py-2 text-[#F6F1E7]">
        <div class="flex items-center gap-3">
          <span class="grid size-9 place-items-center rounded-full border border-[#D9B76E]/40 bg-[#F6F1E7]/10" aria-hidden="true">
            <svg class="size-5 text-[#D9B76E]" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
              <path :d="iconPath('spark')" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </span>
          <span class="text-lg font-bold tracking-normal">{{ t('appName') }}</span>
        </div>
        <button class="ui-button ui-button-ghost text-[#F6F1E7]" type="button" @click="store.historyOpen = true">
          <svg class="size-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
            <path :d="iconPath('history')" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          <span>{{ t('history') }}</span>
        </button>
      </header>

      <main class="grid flex-1 content-start gap-5 pb-10 pt-4 md:pt-8">
        <section v-if="store.view === 'input'" class="mx-auto w-full max-w-[820px]">
          <div class="mb-5 text-[#F6F1E7]">
            <h1 class="max-w-[760px] text-[2rem] font-bold leading-tight sm:text-4xl">{{ t('title') }}</h1>
            <p class="mt-3 max-w-[720px] text-base leading-7 text-[#D7D0C2]">{{ t('subtitle') }}</p>
          </div>

          <div class="reading-panel p-4 sm:p-6">
            <label class="mb-3 block text-lg font-bold" for="dream-input">{{ t('label') }}</label>
            <textarea
              id="dream-input"
              ref="inputRef"
              class="dream-input"
              :placeholder="t('placeholder')"
              :value="store.dreamText"
              maxlength="1200"
              @input="store.setDream(($event.target as HTMLTextAreaElement).value)"
            />
            <div class="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div class="min-h-5 text-sm" :class="charHintClass">
                <span v-if="store.charCount === 0">{{ t('emptyHint') }}</span>
                <span v-else-if="store.charCount < 8">{{ t('shortInput') }}</span>
                <span v-else-if="store.charCount > 1050">{{ t('longInput') }} {{ store.charCount }}/1200</span>
                <span v-else>{{ t('readyHint', { count: store.charCount }) }}</span>
              </div>
              <button class="ui-button ui-button-primary min-h-11 w-full sm:w-auto" type="button" :disabled="!store.canSubmit" @click="submit">
                <svg class="size-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                  <path :d="iconPath('spark')" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
                <span>{{ t('submit') }}</span>
              </button>
            </div>
          </div>

          <div class="mt-4">
            <div class="mb-2 text-sm font-bold text-[#F6F1E7]">{{ t('examples') }}</div>
            <div class="grid gap-3 sm:grid-cols-3">
              <button v-for="example in examples" :key="example.label" class="example-card" type="button" @click="fillExample(example.text)">
                <span class="text-sm font-bold text-[#1F2933]">{{ example.label }}</span>
                <span class="mt-1 line-clamp-2 text-left text-xs leading-5 text-[#667085]">{{ example.text }}</span>
              </button>
            </div>
            <p v-if="justFilledExample" class="mt-2 text-sm text-[#D9B76E]">{{ t('exampleFilled') }}</p>
          </div>

          <p class="notice-band mt-4">{{ t('boundary') }}</p>
        </section>

        <section v-else-if="store.view === 'loading'" class="mx-auto w-full max-w-[820px]">
          <div class="reading-panel p-5 sm:p-7">
            <div class="flex items-start gap-4">
              <div class="loading-mark" aria-hidden="true">
                <svg class="size-6" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                  <path :d="iconPath('spark')" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </div>
              <div>
                <h2 class="text-xl font-bold">{{ t('loadingTitle') }}</h2>
                <p class="mt-2 leading-7 text-[#667085]">{{ t('loadingDesc') }}</p>
              </div>
            </div>
          </div>
        </section>

        <section v-else class="mx-auto w-full max-w-[820px]">
          <div v-if="store.error" class="mb-4 border-l-4 border-[#B94A48] bg-[#FFFDF8] p-4 text-[#1F2933] shadow-[0_16px_40px_rgba(15,23,42,0.18)]">
            <h2 class="text-lg font-bold text-[#B94A48]">{{ t('errorTitle') }}</h2>
            <p class="mt-2 leading-7 text-[#667085]">{{ store.error.message }}</p>
            <div v-if="!store.currentResult" class="mt-4 flex flex-col gap-2 sm:flex-row">
              <button v-if="store.error.retryable" class="ui-button ui-button-primary" type="button" @click="submit">
                <svg class="size-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                  <path :d="iconPath('refresh')" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
                <span>{{ t('retry') }}</span>
              </button>
              <button class="ui-button ui-button-secondary" type="button" @click="store.returnToEdit">
                <svg class="size-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                  <path :d="iconPath('edit')" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
                <span>{{ t('edit') }}</span>
              </button>
            </div>
          </div>

          <template v-if="store.currentResult">
            <div class="reading-panel overflow-hidden">
              <div class="border-t-4 border-[#C58A2B] p-4 sm:p-6">
                <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p class="text-sm font-bold text-[#2F7D78]">{{ store.currentSource === 'minimax' ? store.currentModel : t('fallbackTitle') }}</p>
                    <h1 class="mt-1 text-2xl font-bold">{{ t('completeTitle') }}</h1>
                    <p class="mt-2 leading-7 text-[#667085]">{{ t('completeDesc') }}</p>
                  </div>
                  <div class="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-end">
                    <button class="ui-button ui-button-secondary" type="button" @click="store.copyResult">
                      <svg class="size-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                        <path :d="iconPath('copy')" stroke-linecap="round" stroke-linejoin="round" />
                      </svg>
                      <span>{{ t('copy') }}</span>
                    </button>
                    <button class="ui-button ui-button-secondary" type="button" :disabled="store.isLoading" @click="regenerate">
                      <svg class="size-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                        <path :d="iconPath('refresh')" stroke-linecap="round" stroke-linejoin="round" />
                      </svg>
                      <span>{{ t('regenerate') }}</span>
                    </button>
                    <button class="ui-button ui-button-plain col-span-2 sm:col-span-1" type="button" @click="store.returnToEdit">
                      <svg class="size-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                        <path :d="iconPath('back')" stroke-linecap="round" stroke-linejoin="round" />
                      </svg>
                      <span>{{ t('edit') }}</span>
                    </button>
                  </div>
                </div>
                <p v-if="store.currentNotice" class="notice-band mt-4">{{ store.currentNotice }}</p>
              </div>
            </div>

            <article class="mt-4 rounded-[8px] border border-[#E6D9C4] bg-[#F6F1E7] p-4">
              <div class="mb-2 flex items-center justify-between gap-3">
                <h2 class="font-bold">{{ t('yourDream') }}</h2>
                <button v-if="store.dreamText.length > 120" class="text-sm font-bold text-[#2F7D78] focus-visible:outline-2 focus-visible:outline-[#C58A2B]" type="button" @click="store.summaryExpanded = !store.summaryExpanded">
                  {{ store.summaryExpanded ? t('collapse') : t('expand') }}
                </button>
              </div>
              <p class="whitespace-pre-wrap break-words text-sm leading-7 text-[#667085]">{{ summaryText }}</p>
            </article>

            <div class="mt-4 grid gap-4">
              <section v-for="section in sections" :key="section.key" class="result-section" :class="{ 'border-l-4 border-l-[#C58A2B]': section.key === 'overview' }">
                <h2 class="flex items-center gap-2 text-base font-bold">
                  <span class="size-2 rounded-full bg-[#C58A2B]" aria-hidden="true"></span>
                  <span>{{ section.title }}</span>
                </h2>
                <p class="mt-2 whitespace-pre-wrap break-words leading-7">{{ store.currentResult[section.key] }}</p>
              </section>
            </div>

            <div class="mt-5 flex flex-col gap-3 sm:flex-row sm:justify-end">
              <button class="ui-button ui-button-primary" type="button" @click="store.copyResult">
                <svg class="size-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                  <path :d="iconPath('copy')" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
                <span>{{ t('copyResult') }}</span>
              </button>
              <button class="ui-button ui-button-secondary" type="button" @click="regenerate">
                <svg class="size-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                  <path :d="iconPath('refresh')" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
                <span>{{ t('regenerate') }}</span>
              </button>
              <button class="ui-button ui-button-plain" type="button" @click="store.returnToEdit">
                <svg class="size-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                  <path :d="iconPath('back')" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
                <span>{{ t('edit') }}</span>
              </button>
            </div>
            <p class="notice-band mt-4">{{ t('boundary') }}</p>
          </template>
        </section>
      </main>
    </div>

    <div v-if="store.historyOpen" class="fixed inset-0 z-20 bg-black/40" @click.self="store.historyOpen = false">
      <aside class="history-drawer">
        <div class="flex items-center justify-between border-b border-[#E6D9C4] p-4">
          <h2 class="text-lg font-bold">{{ t('recent') }}</h2>
          <button class="icon-button" type="button" :aria-label="t('close')" @click="store.historyOpen = false">
            <svg class="size-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path :d="iconPath('close')" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </button>
        </div>
        <div class="max-h-[calc(100vh-6rem)] overflow-y-auto p-4">
          <p v-if="store.history.length === 0" class="rounded-[8px] bg-[#F1E7D2] p-4 text-sm leading-6 text-[#667085]">{{ t('noHistory') }}</p>
          <button v-for="item in store.history" v-else :key="item.id" class="history-item" type="button" @click="store.selectHistory(item)">
            <span class="line-clamp-2 text-sm font-bold leading-6">{{ item.dream }}</span>
            <span class="mt-2 line-clamp-2 text-xs leading-5 text-[#667085]">{{ item.result.overview }}</span>
            <span class="mt-2 text-xs text-[#8A7967]">{{ new Date(item.createdAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) }}</span>
          </button>
        </div>
      </aside>
    </div>

    <div v-if="store.copiedState !== 'idle'" class="toast" :class="store.copiedState === 'success' ? 'border-[#2F7D4F] text-[#2F7D4F]' : 'border-[#B94A48] text-[#B94A48]'">
      {{ store.copiedState === 'success' ? t('copied') : t('copyFailed') }}
    </div>
  </div>
</template>
