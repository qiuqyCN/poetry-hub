import type { Poem } from '../types/poetry'

/** 诗词稳定主键：基于本地库 id，简繁共用同一键 */
export function poemKey(poem: Pick<Poem, 'id'>): string {
  return `poem:${poem.id}`
}

/** 赏析缓存主键：只保存简体，简繁共用一份缓存 */
export function poemInsightKey(poem: Pick<Poem, 'id'>): string {
  return poemKey(poem)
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

/** 详情页路径：/poems/{id} */
export function poemPath(poem: Pick<Poem, 'id'>): string {
  return `/poems/${poem.id}`
}
