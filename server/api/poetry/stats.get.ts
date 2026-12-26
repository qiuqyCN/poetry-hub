import type { Statistics, StatisticsResponse } from '#shared/types/poetry'

export default cachedEventHandler(
  async () => {
    // 上游 /stats 直接返回统计对象、没有 data 包装，这里统一成文档约定的结构
    const result = await poetryFetch<Statistics | StatisticsResponse>('/stats')
    return 'data' in result ? result : { data: result }
  },
  {
    maxAge: 60 * 60,
    swr: true,
    name: 'poetry-stats',
    getKey: () => 'stats',
  },
)
