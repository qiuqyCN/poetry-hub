import type { SitemapIndexEntry } from '../utils/sitemap'
import { getPoemSitemapCount } from '../utils/poemRepository'
import { getPoetryDbLastmod } from '../utils/poemDb'
import { getSiteUrl } from '../utils/site'
import {
  SITEMAP_FULL_TTL_MS,
  SITEMAP_PARTIAL_TTL_MS,
  SITEMAP_POEM_PAGE_SIZE,
  poemSitemapUrl,
  renderSitemapIndex,
} from '../utils/sitemap'

let cache: { xml: string; expiresAt: number } | null = null

function buildSitemapIndex() {
  const site = getSiteUrl()
  const lastmod = getPoetryDbLastmod()
  let partial = false
  const entries: SitemapIndexEntry[] = [
    { loc: `${site}/sitemap-pages.xml`, lastmod },
  ]

  try {
    const total = getPoemSitemapCount('zh-Hans')
    const pages = Math.ceil(total / SITEMAP_POEM_PAGE_SIZE)
    for (let page = 1; page <= pages; page++) {
      entries.push({ loc: poemSitemapUrl(site, page), lastmod })
    }
  } catch (err) {
    partial = true
    console.error('[sitemap] 诗词数量获取失败', err)
  }

  return { xml: renderSitemapIndex(entries), ttl: partial ? SITEMAP_PARTIAL_TTL_MS : SITEMAP_FULL_TTL_MS }
}

export default defineEventHandler((event) => {
  setHeader(event, 'content-type', 'application/xml; charset=utf-8')
  setHeader(event, 'cache-control', 'public, max-age=3600')

  if (cache && cache.expiresAt > Date.now()) {
    return cache.xml
  }

  const { xml, ttl } = buildSitemapIndex()
  cache = { xml, expiresAt: Date.now() + ttl }
  return xml
})
