import type { Poem, PoetryLang } from '../types/poetry'

/** 诗词稳定主键：基于本地库 id，简繁共用同一键 */
export function poemKey(poem: Pick<Poem, 'id'>): string {
  return `poem:${poem.id}`
}

/** 赏析缓存主键：同诗简繁正文不同，按语言分别缓存 */
export function poemInsightKey(poem: Pick<Poem, 'id'>, lang: PoetryLang): string {
  return `${poemKey(poem)}:${lang}`
}

/** 详情页路径：/poems/{id} */
export function poemPath(poem: Pick<Poem, 'id'>): string {
  return `/poems/${poem.id}`
}
