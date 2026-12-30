import type { InsightStateResponse } from '#shared/types/insight'
import { findInsightByKey, getGuestInsightLimit, getInsightConfig, getUserInsightLimit } from '../../utils/insight'
import { localizeInsight } from '../../utils/insightConvert'
import { normalizePoetryLang } from '../../utils/poemDb'

export default defineEventHandler((event): InsightStateResponse => {
  setHeader(event, 'cache-control', 'no-store')
  const query = getQuery(event)
  const key = typeof query.key === 'string' ? query.key.trim() : ''
  const lang = normalizePoetryLang(query.lang)
  const cached = key && key.length <= 300 ? findInsightByKey(key) : null
  const insight = cached ? localizeInsight(cached, lang) : null

  return {
    data: {
      enabled: Boolean(getInsightConfig()),
      insight,
      limits: {
        guestPerHour: getGuestInsightLimit(),
        userPerHour: getUserInsightLimit(),
      },
    },
  }
})
