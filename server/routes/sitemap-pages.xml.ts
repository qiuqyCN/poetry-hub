import type { SitemapEntry } from '../utils/sitemap'
import { listAllAuthorsForSitemap, listDynasties, listTypes } from '../utils/poemRepository'
import { getPoetryDbLastmod } from '../utils/poemDb'
import { getSiteUrl } from '../utils/site'
import {
  SITEMAP_FULL_TTL_MS,
  SITEMAP_PARTIAL_TTL_MS,
  addBilingual,
  renderUrlset,
} from '../utils/sitemap'

let cache: { xml: string; expiresAt: number } | null = null

function buildPagesSitemap() {
  const site = getSiteUrl()
  const lastmod = getPoetryDbLastmod()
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
    addBilingual(entries, site, path, { changefreq, priority, lastmod })
  }

  try {
    for (const item of listDynasties('zh-Hans')) {
      if (item.poem_count > 0) {
        addBilingual(entries, site, `/dynasties/${item.id}`, { changefreq: 'weekly', priority: '0.7', lastmod })
      }
    }
  } catch (err) {
    partial = true
    console.error('[sitemap] 朝代数据获取失败', err)
  }

  try {
    for (const item of listTypes('zh-Hans')) {
      if (item.poem_count > 0) {
        addBilingual(entries, site, `/types/${item.id}`, { changefreq: 'weekly', priority: '0.7', lastmod })
      }
    }
  } catch (err) {
    partial = true
    console.error('[sitemap] 体裁数据获取失败', err)
  }

  try {
    for (const author of listAllAuthorsForSitemap('zh-Hans')) {
      addBilingual(entries, site, `/authors/${author.id}`, { changefreq: 'monthly', priority: '0.6', lastmod })
    }
  } catch (err) {
    partial = true
    console.error('[sitemap] 作者数据获取失败', err)
  }

  return { xml: renderUrlset(entries), ttl: partial ? SITEMAP_PARTIAL_TTL_MS : SITEMAP_FULL_TTL_MS }
}

export default defineEventHandler((event) => {
  setHeader(event, 'content-type', 'application/xml; charset=utf-8')
  setHeader(event, 'cache-control', 'public, max-age=3600')

  if (cache && cache.expiresAt > Date.now()) {
    return cache.xml
  }

  const { xml, ttl } = buildPagesSitemap()
  cache = { xml, expiresAt: Date.now() + ttl }
  return xml
})
