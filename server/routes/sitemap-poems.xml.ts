import { createError } from 'h3'
import type { SitemapEntry } from '../utils/sitemap'
import { getPoemSitemapCount, listPoemIdsForSitemap } from '../utils/poemRepository'
import { getPoetryDbLastmod } from '../utils/poemDb'
import { getSiteUrl } from '../utils/site'
import { SITEMAP_POEM_PAGE_SIZE, addBilingual, renderUrlset } from '../utils/sitemap'

export default defineEventHandler((event) => {
  setHeader(event, 'content-type', 'application/xml; charset=utf-8')
  setHeader(event, 'cache-control', 'public, max-age=3600')

  const query = getQuery(event)
  const raw = typeof query.page === 'string' ? query.page.trim() : ''
  if (!/^\d+$/.test(raw)) {
    throw createError({ statusCode: 404, statusMessage: 'Not Found', message: 'Not Found' })
  }
  const page = Number(raw)
  const total = getPoemSitemapCount('zh-Hans')
  const maxPage = Math.max(Math.ceil(total / SITEMAP_POEM_PAGE_SIZE), 1)
  if (!Number.isSafeInteger(page) || page < 1 || page > maxPage) {
    throw createError({ statusCode: 404, statusMessage: 'Not Found', message: 'Not Found' })
  }

  const site = getSiteUrl()
  const lastmod = getPoetryDbLastmod()
  const ids = listPoemIdsForSitemap('zh-Hans', (page - 1) * SITEMAP_POEM_PAGE_SIZE, SITEMAP_POEM_PAGE_SIZE)
  const entries: SitemapEntry[] = []
  for (const id of ids) {
    addBilingual(entries, site, `/poems/${id}`, { changefreq: 'monthly', priority: '0.6', lastmod })
  }
  return renderUrlset(entries)
})
