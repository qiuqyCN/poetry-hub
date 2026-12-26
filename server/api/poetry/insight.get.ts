import type { InsightStateResponse } from '#shared/types/insight'
import { findInsightByKey, getInsightConfig } from '../../utils/insight'

export default defineEventHandler((event): InsightStateResponse => {
  setHeader(event, 'cache-control', 'no-store')
  const query = getQuery(event)
  const key = typeof query.key === 'string' ? query.key.trim() : ''
  const insight = key && key.length <= 300 ? findInsightByKey(key) : null

  return {
    data: {
      enabled: Boolean(getInsightConfig()),
      insight,
    },
  }
})
