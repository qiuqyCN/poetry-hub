import { getSiteUrl } from '../utils/site'

export default defineEventHandler((event) => {
  setHeader(event, 'content-type', 'text/plain; charset=utf-8')
  setHeader(event, 'cache-control', 'public, max-age=3600')

  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    'Disallow: /me',
    'Disallow: /login',
    'Disallow: /forgot-password',
    'Disallow: /reset-password',
    'Disallow: /search',
    'Disallow: /zh-Hant/me',
    'Disallow: /zh-Hant/login',
    'Disallow: /zh-Hant/forgot-password',
    'Disallow: /zh-Hant/reset-password',
    'Disallow: /zh-Hant/search',
    '',
    `Sitemap: ${getSiteUrl()}/sitemap.xml`,
    '',
  ].join('\n')
})
