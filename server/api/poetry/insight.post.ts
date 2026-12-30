import type { InsightResponse } from '#shared/types/insight'
import type { PoetryLang } from '#shared/types/poetry'
import { createError, isError } from 'h3'
import { findInsight, generateInsight, getDailyInsightLimit, getInflightInsight, getInsightConfig } from '../../utils/insight'
import { normalizePoetryLang } from '../../utils/poemDb'

const MAX_POEM_CHARS = 4000
const HOUR_MS = 60 * 60_000
const DAY_MS = 24 * HOUR_MS
// 游客按 IP 每小时 3 次，登录用户按账号每小时 20 次
const GUEST_LIMIT = 3
const USER_LIMIT = 20

export default defineEventHandler(async (event): Promise<InsightResponse> => {
  const body = await readBody<Record<string, unknown>>(event).catch(() => ({}))
  const poem = parsePoemSnapshot(body?.poem)
  const lang: PoetryLang = normalizePoetryLang(body?.lang)

  // 缓存命中直接返回，不调用模型也不占用额度
  const cached = findInsight(poem, lang)
  if (cached) return { data: cached }

  if (poem.content.join('').length > MAX_POEM_CHARS) {
    throw createError({
      statusCode: 400,
      statusMessage: '这首诗篇幅过长，暂不支持生成赏析',
      message: '这首诗篇幅过长，暂不支持生成赏析',
    })
  }

  if (!getInsightConfig()) {
    throw createError({
      statusCode: 503,
      statusMessage: '译文赏析暂未开放，请稍后再试',
      message: '译文赏析暂未开放，请稍后再试',
    })
  }

  // 同一首诗正在生成时直接复用，不重复占用额度
  const pending = getInflightInsight(poem, lang)
  if (!pending) {
    // 游客按 IP 限额，登录用户按账号限额，另加全局每日保护上限
    const user = getSessionUser(event)
    if (user) {
      enforceRateLimitFor(`user:${user.id}`, 'insight', USER_LIMIT, HOUR_MS)
    } else {
      enforceRateLimit(event, 'insight', GUEST_LIMIT, HOUR_MS)
    }
    enforceRateLimitFor('global', 'insight', getDailyInsightLimit(), DAY_MS)
  }

  try {
    const insight = await (pending ?? generateInsight(poem, lang))
    return { data: insight }
  } catch (err) {
    if (isError(err)) throw err
    console.error('[insight] 生成异常', err)
    throw createError({
      statusCode: 502,
      statusMessage: '赏析生成失败，请稍后再试',
      message: '赏析生成失败，请稍后再试',
    })
  }
})
