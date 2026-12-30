/** 站点对外公开地址，供 robots.txt、sitemap 等使用 */
export function getSiteUrl() {
  const raw = (process.env.PUBLIC_SITE_URL || 'http://localhost:3000').trim()
  return (raw || 'http://localhost:3000').replace(/\/+$/, '')
}
