const dayFormatter = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
})

const dateTimeFormatter = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

function startOfDay(timestamp: number) {
  const date = new Date(timestamp)
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

/** 今天的日期标签：今天 / 昨天 / 2026年12月26日 */
export function formatDayLabel(timestamp: number) {
  const today = startOfDay(Date.now())
  const day = startOfDay(timestamp)
  const diff = Math.round((today - day) / 86_400_000)
  if (diff === 0) return '今天'
  if (diff === 1) return '昨天'
  return dayFormatter.format(new Date(timestamp))
}

export function formatDate(timestamp: number) {
  return dayFormatter.format(new Date(timestamp))
}

export function formatDateTime(timestamp: number) {
  return dateTimeFormatter.format(new Date(timestamp))
}
