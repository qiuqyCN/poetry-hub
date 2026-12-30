import type { PoetryLang } from '#shared/types/poetry'
import { listAllAuthorsForSitemap, listDynasties, listTypes } from '../utils/poemRepository'
import { getSiteUrl } from '../utils/site'

// 朝代、体裁与作者页来自本地诗词库；结果整体缓存 12 小时
const FULL_TTL_MS = 12 * 60 * 60_000
const PARTIAL_TTL_MS = 5 * 60_000

interface SitemapEntry {
  loc: string
  changefreq?: string
  priority?: string
  alternates?: { hreflang: string; href: string }[]
}

let cache: { xml: string; expiresAt: number } | null = null

function escapeXml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function renderXml(entries: SitemapEntry[]) {
  const urls = entries.map((entry) => {
    const parts = [`<loc>${escapeXml(entry.loc)}</loc>`]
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

function localizedPath(path: string, lang: PoetryLang) {
  if (lang === 'zh-Hans') return path
  if (path === '/' || path === '') return '/zh-Hant'
  return `/zh-Hant${path}`
}

function addBilingual(entries: SitemapEntry[], site: string, path: string, changefreq?: string, priority?: string) {
  const hans = `${site}${localizedPath(path, 'zh-Hans')}`
  const hant = `${site}${localizedPath(path, 'zh-Hant')}`
  const alternates = [
    { hreflang: 'zh-Hans', href: hans },
    { hreflang: 'zh-Hant', href: hant },
    { hreflang: 'x-default', href: hans },
  ]
  entries.push({ loc: hans, changefreq, priority, alternates })
  entries.push({ loc: hant, changefreq, priority, alternates })
}

function buildSitemap() {
  const site = getSiteUrl()
  let partial = false
  const entries: SitemapEntry[] = []

  const staticPages: [string, string, string][] = [
    ['/', 'daily', '1.0'],
    ['/poems', 'daily', '0.9'],
    ['/authors', 'weekly', '0.8'],
    ['/dynasties', 'weekly', '0.8'],
    ['/types', 'weekly', '0.8'],
    ['/feihualing', 'weekly', '0.7'],
  ]
  for (const [path, changefreq, priority] of staticPages) {
    addBilingual(entries, site, path, changefreq, priority)
  }

  try {
    for (const item of listDynasties('zh-Hans')) {
      if (item.poem_count > 0) addBilingual(entries, site, `/dynasties/${item.id}`, 'weekly', '0.7')
    }
  } catch (err) {
    partial = true
    console.error('[sitemap] 朝代数据获取失败', err)
  }

  try {
    for (const item of listTypes('zh-Hans')) {
      if (item.poem_count > 0) addBilingual(entries, site, `/types/${item.id}`, 'weekly', '0.7')
    }
  } catch (err) {
    partial = true
    console.error('[sitemap] 体裁数据获取失败', err)
  }

  try {
    for (const author of listAllAuthorsForSitemap('zh-Hans')) {
      addBilingual(entries, site, `/authors/${author.id}`, 'monthly', '0.6')
    }
  } catch (err) {
    partial = true
    console.error('[sitemap] 作者数据获取失败', err)
  }

  return { xml: renderXml(entries), ttl: partial ? PARTIAL_TTL_MS : FULL_TTL_MS }
}

export default defineEventHandler((event) => {
  setHeader(event, 'content-type', 'application/xml; charset=utf-8')
  setHeader(event, 'cache-control', 'public, max-age=3600')

  if (cache && cache.expiresAt > Date.now()) {
    return cache.xml
  }

  const { xml, ttl } = buildSitemap()
  cache = { xml, expiresAt: Date.now() + ttl }
  return xml
})
