import type { Poem } from '../types/poetry'

/** 稳定的 32 位哈希（FNV-1a），用于在无诗词 ID 的情况下生成可复现的短键 */
function hash(input: string): string {
  let value = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    value ^= input.charCodeAt(i)
    value = Math.imul(value, 0x01000193)
  }
  return (value >>> 0).toString(36)
}

/** 诗主键：作者 + 标题 + 首句，因上游 Poem 不返回 id */
export function poemKey(poem: Pick<Poem, 'title' | 'content' | 'author'>): string {
  const author = poem.author?.name ?? ''
  const firstLine = (poem.content?.[0] ?? '').replace(/\s/g, '')
  return `${author}|${poem.title}|${hash(firstLine)}`
}

/** 详情页路径：/poems/{作者}/{标题}-{短哈希} */
export function poemPath(poem: Pick<Poem, 'title' | 'content' | 'author'>): string {
  const author = poem.author?.name ?? '佚名'
  const shortKey = poemKey(poem).split('|')[2]
  return `/poems/${encodeURIComponent(author)}/${encodeURIComponent(poem.title)}-${shortKey}`
}

/** 从路由参数中拆出标题与短哈希 */
export function parsePoemSlug(slug: string): { title: string; key: string } {
  const index = slug.lastIndexOf('-')
  if (index <= 0) return { title: slug, key: '' }
  return { title: slug.slice(0, index), key: slug.slice(index + 1) }
}

/** 判断列表中的某一首是否就是目标诗 */
export function isSamePoem(poem: Poem, title: string, key: string): boolean {
  if (poem.title !== title) return false
  return poemKey(poem).split('|')[2] === key
}
