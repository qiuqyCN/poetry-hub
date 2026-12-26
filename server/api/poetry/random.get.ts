import type { Poem, PoemResponse } from '#shared/types/poetry'

const ALLOWED = ['char', 'author', 'author_id', 'dynasty', 'dynasty_id', 'type_id', 'type_name', 'lang']

export default defineEventHandler(async (event) => {
  setHeader(event, 'cache-control', 'no-store')
  const query = pickQuery(event, ALLOWED)
  // 上游的体裁参数名为 type，这里保留 type_name 作为对外名称
  if (query.type_name) {
    query.type = query.type_name
    delete query.type_name
  }
  // 上游 /poems/random 直接返回诗词对象、没有 data 包装，这里统一成文档约定的结构
  const result = await poetryFetch<Poem | PoemResponse>('/poems/random', query)
  return 'data' in result ? result : { data: result }
})
