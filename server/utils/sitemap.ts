import type { PoetryLang } from '#shared/types/poetry'

/** 单个诗词 sitemap 分片包含的诗词数量（每首诗生成简繁两条 URL，共 40000 条） */
export const SITEMAP_POEM_PAGE_SIZE = 20_000
export const SITEMAP_FULL_TTL_MS = 12 * 60 * 60_000
export const SITEMAP_PARTIAL_TTL_MS = 5 * 60_000

export interface SitemapAlternate {
  hreflang: string
  href: string
}

export interface SitemapEntry {
  loc: string
  lastmod?: string
  changefreq?: string
  priority?: string
  alternates?: SitemapAlternate[]
}

export interface SitemapIndexEntry {
  loc: string
  lastmod?: string
}

export interface SitemapEntryOptions {
  lastmod?: string
  changefreq?: string
  priority?: string
}

export function escapeXml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

export function localizedPath(path: string, lang: PoetryLang) {
  if (lang === 'zh-Hans') return path
  if (path === '/' || path === '') return '/zh-Hant'
  return `/zh-Hant${path}`
}

export function addBilingual(
  entries: SitemapEntry[],
  site: string,
  path: string,
  options: SitemapEntryOptions = {},
) {
  const hans = `${site}${localizedPath(path, 'zh-Hans')}`
  const hant = `${site}${localizedPath(path, 'zh-Hant')}`
  const alternates = [
    { hreflang: 'zh-Hans', href: hans },
    { hreflang: 'zh-Hant', href: hant },
    { hreflang: 'x-default', href: hans },
  ]
  entries.push({ loc: hans, ...options, alternates })
  entries.push({ loc: hant, ...options, alternates })
}

export function renderUrlset(entries: SitemapEntry[]) {
  const urls = entries.map((entry) => {
    const parts = [`<loc>${escapeXml(entry.loc)}</loc>`]
    if (entry.lastmod) parts.push(`<lastmod>${escapeXml(entry.lastmod)}</lastmod>`)
    if (entry.alternates?.length) {
      for (const alt of entry.alternates) {
        parts.push(`<xhtml:link rel="alternate" hreflang="${escapeXml(alt.hreflang)}" href="${escapeXml(alt.href)}" />`)
      }
    }
    if (entry.changefreq) parts.push(`<changefreq>${entry.changefreq}</changefreq>`)
    if (entry.priority) parts.push(`<priority>${entry.priority}</priority>`)
    return `  <url>${parts.join('')}</url>`
  })
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n')
}

export function renderSitemapIndex(entries: SitemapIndexEntry[]) {
  const items = entries.map((entry) => {
    const parts = [`<loc>${escapeXml(entry.loc)}</loc>`]
    if (entry.lastmod) parts.push(`<lastmod>${escapeXml(entry.lastmod)}</lastmod>`)
    return `  <sitemap>${parts.join('')}</sitemap>`
  })
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...items,
    '</sitemapindex>',
    '',
  ].join('\n')
}

export function poemSitemapUrl(site: string, page: number) {
  return `${site}/sitemap-poems.xml?page=${page}`
}
