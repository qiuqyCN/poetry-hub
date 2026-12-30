function dayFormatter(locale: string) {
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

function dateTimeFormatter(locale: string) {
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function startOfDay(timestamp: number) {
  const date = new Date(timestamp)
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

export interface DayLabelOptions {
  locale?: string
  today?: string
  yesterday?: string
}

/** 今天的日期标签：今天 / 昨天 / 2026年12月26日 */
export function formatDayLabel(timestamp: number, options: DayLabelOptions = {}) {
  const locale = options.locale || 'zh-CN'
  const today = startOfDay(Date.now())
  const day = startOfDay(timestamp)
  const diff = Math.round((today - day) / 86_400_000)
  if (diff === 0) return options.today ?? (locale.startsWith('zh-TW') ? '今天' : '今天')
  if (diff === 1) return options.yesterday ?? (locale.startsWith('zh-TW') ? '昨天' : '昨天')
  return dayFormatter(locale).format(new Date(timestamp))
}

export function formatDate(timestamp: number, locale = 'zh-CN') {
  return dayFormatter(locale).format(new Date(timestamp))
}

export function formatDateTime(timestamp: number, locale = 'zh-CN') {
  return dateTimeFormatter(locale).format(new Date(timestamp))
}
