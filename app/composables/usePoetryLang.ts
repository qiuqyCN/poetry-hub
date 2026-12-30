import type { PoetryLang } from '#shared/types/poetry'

/** 当前界面语言与诗词库语言的映射及本地化辅助 */
export function usePoetryLang() {
  const { locale } = useI18n()
  const lang = computed<PoetryLang>(() => (locale.value === 'zh-Hant' ? 'zh-Hant' : 'zh-Hans'))
  const isHant = computed(() => lang.value === 'zh-Hant')
  const numberLocale = computed(() => (isHant.value ? 'zh-TW' : 'zh-CN'))
  const dateLocale = computed(() => (isHant.value ? 'zh-TW' : 'zh-CN'))

  function formatNumber(value: number) {
    return Number(value).toLocaleString(numberLocale.value)
  }

  function formatCompactCount(value: number) {
    if (value >= 10000) {
      const wan = (value / 10000).toFixed(1).replace(/\.0$/, '')
      return `${wan} ${isHant.value ? '萬' : '万'}`
    }
    return formatNumber(value)
  }

  return { lang, isHant, numberLocale, dateLocale, formatNumber, formatCompactCount }
}
