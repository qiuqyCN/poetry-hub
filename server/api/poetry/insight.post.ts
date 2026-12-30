import type { InsightResponse } from '#shared/types/insight'
import type { Poem, PoetryLang } from '#shared/types/poetry'
import { createError, isError } from 'h3'
import { findInsight, generateInsight, getDailyInsightLimit, getGuestInsightLimit, getInflightInsight, getInsightConfig, getUserInsightLimit } from '../../utils/insight'
import { localizeInsight } from '../../utils/insightConvert'
import { normalizePoetryLang } from '../../utils/poemDb'
import { getPoemById } from '../../utils/poemRepository'

const MAX_POEM_CHARS = 4000
const HOUR_MS = 60 * 60_000
const DAY_MS = 24 * HOUR_MS

/** 赏析生成与缓存统一使用本地库简体原文，避免简繁正文不同导致缓存哈希不一致 */
function canonicalPoem(poem: Poem): Poem {
  try {
    return getPoemById('zh-Hans', poem.id) ?? poem
  } catch (error) {
    console.error('[insight] 读取简体原文失败', error instanceof Error ? error.message : error)
    return poem
  }
}

export default defineEventHandler(async (event): Promise<InsightResponse> => {
  const body = await readBody<Record<string, unknown>>(event).catch((): Record<string, unknown> => ({}))
  const poem = canonicalPoem(parsePoemSnapshot(body?.poem))
  const lang: PoetryLang = normalizePoetryLang(body?.lang)

  // 缓存命中直接返回（按请求语言转换），不调用模型也不占用额度
  const cached = findInsight(poem)
  if (cached) return { data: localizeInsight(cached, lang) }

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
  const pending = getInflightInsight(poem)
  if (!pending) {
    // 游客按 IP 限额，登录用户按账号限额，另加全局每日保护上限
    const user = getSessionUser(event)
    const guestLimit = getGuestInsightLimit()
    const userLimit = getUserInsightLimit()
    const dailyLimit = getDailyInsightLimit()
    const hourlyHint = lang === 'zh-Hant' ? '每小時' : '每小时'
    if (user) {
      enforceRateLimitFor(
        `user:${user.id}`,
        'insight',
        userLimit,
        HOUR_MS,
        lang === 'zh-Hant'
          ? `登錄用戶${hourlyHint}可免費生成 ${userLimit} 次，請稍後再試`
          : `登录用户${hourlyHint}可免费生成 ${userLimit} 次，请稍后再试`,
      )
    } else {
      enforceRateLimit(
        event,
        'insight',
        guestLimit,
        HOUR_MS,
        lang === 'zh-Hant'
          ? `匿名用戶${hourlyHint}可免費生成 ${guestLimit} 次；登錄後每小時可免費生成 ${userLimit} 次，請稍後再試`
          : `匿名用户${hourlyHint}可免费生成 ${guestLimit} 次；登录后每小时可免费生成 ${userLimit} 次，请稍后再试`,
      )
    }
    enforceRateLimitFor(
      'global',
      'insight',
      dailyLimit,
      DAY_MS,
      lang === 'zh-Hant' ? '今日全站免費生成額度已用完，請稍後再試' : '今日全站免费生成额度已用完，请稍后再试',
    )
  }

  try {
    const insight = await (pending ?? generateInsight(poem))
    return { data: localizeInsight(insight, lang) }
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
