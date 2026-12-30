import type { Poem, PoetryLang } from '#shared/types/poetry'
import type { InsightAnnotation, PoemInsight } from '#shared/types/insight'
import { createError, isError } from 'h3'
import { poemInsightKey, poemKey } from '#shared/utils/poem'
import { useDb } from './db'

const DEFAULT_BASE_URL = 'https://api.deepseek.com'
const DEFAULT_MODEL = 'deepseek-chat'
const DEFAULT_TIMEOUT_MS = 45_000
const DEFAULT_DAILY_LIMIT = 300

const INSIGHT_COLUMNS = 'poem_key, content_hash, title, author, translation, appreciation, annotations_json, model, created_at, updated_at'

interface InsightRow {
  poem_key: string
  content_hash: string
  title: string
  author: string | null
  translation: string
  appreciation: string
  annotations_json: string
  model: string
  created_at: number
  updated_at: number
}

interface DeepSeekConfig {
  apiKey: string
  baseUrl: string
  model: string
  timeoutMs: number
}

interface GeneratedInsight {
  translation: string
  appreciation: string
  annotations: InsightAnnotation[]
}

const inflight = new Map<string, Promise<PoemInsight>>()

function insightError(statusCode: number, message: string) {
  return createError({ statusCode, statusMessage: message, message })
}

/** 读取 DeepSeek 配置，未配置 API Key 时返回 null（前端据此进入未开放降级态） */
export function getInsightConfig(): DeepSeekConfig | null {
  const apiKey = (process.env.DEEPSEEK_API_KEY || '').trim()
  if (!apiKey) return null

  const baseUrl = (process.env.DEEPSEEK_BASE_URL || DEFAULT_BASE_URL).trim().replace(/\/+$/, '') || DEFAULT_BASE_URL
  const model = (process.env.DEEPSEEK_MODEL || DEFAULT_MODEL).trim() || DEFAULT_MODEL
  const rawTimeout = Number(process.env.DEEPSEEK_TIMEOUT_MS)
  const timeoutMs = Number.isFinite(rawTimeout) && rawTimeout >= 5_000 ? Math.floor(rawTimeout) : DEFAULT_TIMEOUT_MS

  return { apiKey, baseUrl, model, timeoutMs }
}

/** 全局每日（24 小时滚动）生成上限，兜底防止费用失控 */
export function getDailyInsightLimit() {
  const value = Number(process.env.INSIGHT_DAILY_LIMIT)
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : DEFAULT_DAILY_LIMIT
}

/** 对整首诗词内容做稳定哈希，正文变化时让旧缓存失效 */
export function poemContentHash(poem: Pick<Poem, 'id' | 'title' | 'content' | 'author'>) {
  const text = `${poemKey(poem)}|${poem.content.join('\n')}`
  let value = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    value ^= text.charCodeAt(i)
    value = Math.imul(value, 0x01000193)
  }
  return `${text.length}-${(value >>> 0).toString(36)}`
}

function parseAnnotations(raw: string): InsightAnnotation[] {
  try {
    const data = JSON.parse(raw)
    if (!Array.isArray(data)) return []
    const result: InsightAnnotation[] = []
    for (const item of data) {
      if (!item || typeof item !== 'object') continue
      const record = item as Record<string, unknown>
      const term = typeof record.term === 'string' ? record.term.trim() : ''
      const note = typeof record.note === 'string' ? record.note.trim() : ''
      if (term && note) result.push({ term, note })
      if (result.length >= 12) break
    }
    return result
  } catch {
    return []
  }
}

function mapInsight(row: InsightRow): PoemInsight {
  return {
    key: row.poem_key,
    translation: row.translation,
    appreciation: row.appreciation,
    annotations: parseAnnotations(row.annotations_json),
    model: row.model,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

/** 按完整诗词读取缓存；正文哈希不一致时视为未命中 */
export function findInsight(poem: Pick<Poem, 'id' | 'title' | 'content' | 'author'>, lang: PoetryLang = 'zh-Hans'): PoemInsight | null {
  const row = useDb()
    .prepare(`SELECT ${INSIGHT_COLUMNS} FROM poem_insights WHERE poem_key = ?`)
    .get(poemInsightKey(poem, lang)) as unknown as InsightRow | undefined
  if (!row || row.content_hash !== poemContentHash(poem)) return null
  return mapInsight(row)
}

/** 仅按主键读取缓存，供详情页 GET 使用 */
export function findInsightByKey(key: string): PoemInsight | null {
  const row = useDb()
    .prepare(`SELECT ${INSIGHT_COLUMNS} FROM poem_insights WHERE poem_key = ?`)
    .get(key) as unknown as InsightRow | undefined
  return row ? mapInsight(row) : null
}

function saveInsight(poem: Poem, content: GeneratedInsight, model: string, lang: PoetryLang): PoemInsight {
  const now = Date.now()
  const key = poemInsightKey(poem, lang)
  useDb().prepare(`
    INSERT INTO poem_insights (
      poem_key, content_hash, title, author, translation, appreciation,
      annotations_json, model, created_at, updated_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(poem_key) DO UPDATE SET
      content_hash = excluded.content_hash,
      title = excluded.title,
      author = excluded.author,
      translation = excluded.translation,
      appreciation = excluded.appreciation,
      annotations_json = excluded.annotations_json,
      model = excluded.model,
      updated_at = excluded.updated_at
  `).run(
    key,
    poemContentHash(poem),
    poem.title.slice(0, 200),
    poem.author?.name?.slice(0, 80) ?? null,
    content.translation,
    content.appreciation,
    JSON.stringify(content.annotations),
    model,
    now,
    now,
  )

  return findInsight(poem, lang) as PoemInsight
}

function cleanText(value: unknown, maxLength: number) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : ''
}

function invalidModelOutput(reason: string): never {
  console.error(`[insight] ${reason}`)
  throw insightError(502, '赏析生成失败，请稍后再试')
}

/** 解析并校验模型返回的 JSON，格式不符合预期时按上游失败降级 */
function parseModelContent(raw: string): GeneratedInsight {
  let text = raw.trim()
  if (text.startsWith('```')) {
    text = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    const start = text.indexOf('{')
    const end = text.lastIndexOf('}')
    if (start >= 0 && end > start) {
      try {
        parsed = JSON.parse(text.slice(start, end + 1))
      } catch {
        // 交给下面统一处理
      }
    }
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    invalidModelOutput('DeepSeek 返回内容不是合法 JSON 对象')
  }

  const record = parsed as Record<string, unknown>
  const translation = cleanText(record.translation, 4000)
  const appreciation = cleanText(record.appreciation, 4000)
  if (!translation || !appreciation) {
    invalidModelOutput('DeepSeek 返回内容缺少译文或赏析')
  }

  const annotations: InsightAnnotation[] = []
  if (Array.isArray(record.annotations)) {
    for (const item of record.annotations) {
      if (!item || typeof item !== 'object') continue
      const entry = item as Record<string, unknown>
      const term = cleanText(entry.term, 40)
      const note = cleanText(entry.note, 300)
      if (term && note) annotations.push({ term, note })
      if (annotations.length >= 12) break
    }
  }

  return { translation, appreciation, annotations }
}

function buildUserPrompt(poem: Poem, lang: PoetryLang) {
  const author = poem.author?.name ?? '佚名'
  const dynasty = poem.dynasty?.name ? `（${poem.dynasty.name}）` : ''
  const type = poem.type?.name ? `\n体裁：${poem.type.name}` : ''
  const langNote = lang === 'zh-Hant' ? '\n请使用繁体中文输出。' : ''
  return `请解读下面这首诗词：\n\n标题：${poem.title}\n作者：${author}${dynasty}${type}\n正文：\n${poem.content.join('\n')}${langNote}`
}

const SYSTEM_PROMPT = [
  '你是一位严谨的中国古典诗词鉴赏编辑，面向普通读者。',
  '请根据给出的诗词，生成白话译文、简要赏析和重点字词注释。',
  '要求：忠实原作，不编造作者生平与史实；语言平实、具体，避免空泛套话。',
  '白话译文保留诗意、通顺自然；赏析 120-250 字；字词注释最多 8 条，每项包含 term 与 note，没有可留空数组。',
  '只输出一个 JSON 对象，不要输出 Markdown 代码块或任何额外说明。',
  'JSON 格式：{"translation":"整首诗的白话译文","appreciation":"赏析","annotations":[{"term":"字词","note":"简要解释"}]}',
].join('\n')

function systemPromptFor(lang: PoetryLang) {
  return lang === 'zh-Hant'
    ? `${SYSTEM_PROMPT}\n请使用繁体中文撰写译文、赏析与注释。`
    : SYSTEM_PROMPT
}

async function requestDeepSeekInsight(poem: Poem, config: DeepSeekConfig, lang: PoetryLang): Promise<GeneratedInsight> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), config.timeoutMs)

  try {
    const response = await fetch(`${config.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        messages: [
          { role: 'system', content: systemPromptFor(lang) },
          { role: 'user', content: buildUserPrompt(poem, lang) },
        ],
        temperature: 0.6,
        max_tokens: 2000,
        response_format: { type: 'json_object' },
      }),
      signal: controller.signal,
    })

    if (!response.ok) {
      const detail = await response.text().catch(() => '')
      console.error(`[insight] DeepSeek 返回 HTTP ${response.status}: ${detail.slice(0, 300)}`)
      throw insightError(502, '赏析生成失败，请稍后再试')
    }

    const payload = await response.json() as {
      choices?: Array<{ message?: { content?: string } }>
    }
    const content = payload.choices?.[0]?.message?.content
    if (typeof content !== 'string' || !content.trim()) {
      invalidModelOutput('DeepSeek 返回内容为空')
    }
    return parseModelContent(content)
  } catch (err) {
    if (isError(err)) throw err
    const aborted = err instanceof Error && err.name === 'AbortError'
    console.error(`[insight] DeepSeek 请求异常: ${aborted ? '请求超时' : String(err)}`)
    throw insightError(502, aborted ? '赏析生成耗时过长，请稍后再试' : '赏析生成失败，请稍后再试')
  } finally {
    clearTimeout(timer)
  }
}

/** 查询同主键正在进行的生成任务，供并发请求直接复用 */
export function getInflightInsight(poem: Pick<Poem, 'id' | 'title' | 'content' | 'author'>, lang: PoetryLang = 'zh-Hans'): Promise<PoemInsight> | null {
  return inflight.get(poemInsightKey(poem, lang)) ?? null
}

/** 生成并缓存赏析；同主键并发请求复用同一次模型调用，避免重复扣费 */
export function generateInsight(poem: Poem, lang: PoetryLang = 'zh-Hans'): Promise<PoemInsight> {
  const key = poemInsightKey(poem, lang)
  const existing = inflight.get(key)
  if (existing) return existing

  const config = getInsightConfig()
  if (!config) {
    return Promise.reject(insightError(503, '译文赏析暂未开放，请稍后再试'))
  }

  const task = (async () => {
    const content = await requestDeepSeekInsight(poem, config, lang)
    return saveInsight(poem, content, config.model, lang)
  })()

  inflight.set(key, task)
  const cleanup = () => {
    inflight.delete(key)
  }
  task.then(cleanup, cleanup)
  return task
}
