import type { MaybeRefOrGetter } from 'vue'
import { toValue } from 'vue'

const DEFAULT_IMAGE = '/og-image.png'

export interface BreadcrumbItem {
  name: string
  path: string
}

interface PageSeoOptions {
  title?: MaybeRefOrGetter<string>
  description?: MaybeRefOrGetter<string>
  path?: MaybeRefOrGetter<string>
  type?: MaybeRefOrGetter<string>
  image?: MaybeRefOrGetter<string>
  noindex?: MaybeRefOrGetter<boolean>
  jsonLd?: MaybeRefOrGetter<Record<string, unknown> | null | undefined>
  breadcrumbs?: MaybeRefOrGetter<BreadcrumbItem[] | null | undefined>
}

/** 站点对外公开地址（服务端来自 PUBLIC_SITE_URL / NUXT_PUBLIC_SITE_URL） */
export function useSiteUrl() {
  const config = useRuntimeConfig()
  return computed(() => String(config.public.siteUrl || 'http://localhost:3000').replace(/\/+$/, ''))
}

function stripLocalePrefix(path: string) {
  if (path === '/zh-Hant') return '/'
  if (path.startsWith('/zh-Hant/')) return path.slice('/zh-Hant'.length) || '/'
  return path || '/'
}

function withLocalePrefix(path: string, prefix: boolean) {
  if (!prefix) return path
  if (path === '/') return '/zh-Hant'
  return `/zh-Hant${path.startsWith('/') ? path : `/${path}`}`
}

/** 统一页面 SEO：标题、描述、canonical、hreflang、Open Graph、Twitter Card 与可选 JSON-LD */
export function usePageSeo(options: PageSeoOptions = {}) {
  const route = useRoute()
  const siteUrl = useSiteUrl()
  const { t, locale } = useI18n()

  const isHant = computed(() => locale.value === 'zh-Hant')
  const title = computed(() => (toValue(options.title) ?? '').trim())
  const description = computed(() => (toValue(options.description) ?? '').trim() || t('site.description'))
  const noindex = computed(() => Boolean(toValue(options.noindex)))

  const logicalPath = computed(() => {
    const raw = toValue(options.path) ?? route.path
    if (/^https?:\/\//.test(raw)) {
      try {
        const url = new URL(raw)
        return stripLocalePrefix(url.pathname)
      } catch {
        return '/'
      }
    }
    return stripLocalePrefix(raw.startsWith('/') ? raw : `/${raw}`)
  })

  const canonicalUrl = computed(() => {
    const raw = toValue(options.path)
    if (raw && /^https?:\/\//.test(raw)) {
      const url = new URL(raw)
      url.pathname = withLocalePrefix(stripLocalePrefix(url.pathname), isHant.value)
      return url.toString()
    }
    return `${siteUrl.value}${withLocalePrefix(logicalPath.value, isHant.value)}`
  })

  const alternateLinks = computed(() => {
    if (noindex.value) return []
    const hans = `${siteUrl.value}${withLocalePrefix(logicalPath.value, false)}`
    const hant = `${siteUrl.value}${withLocalePrefix(logicalPath.value, true)}`
    return [
      { rel: 'alternate', hreflang: 'zh-Hans', href: hans },
      { rel: 'alternate', hreflang: 'zh-Hant', href: hant },
      { rel: 'alternate', hreflang: 'x-default', href: hans },
    ]
  })

  const imageUrl = computed(() => {
    const raw = toValue(options.image) ?? DEFAULT_IMAGE
    if (/^https?:\/\//.test(raw)) return raw
    return `${siteUrl.value}${raw.startsWith('/') ? raw : `/${raw}`}`
  })

  const fullTitle = computed(() => (title.value ? `${title.value} · ${t('site.name')}` : t('site.name')))

  const jsonLdText = computed(() => {
    const data = toValue(options.jsonLd)
    const crumbs = noindex.value ? [] : (toValue(options.breadcrumbs) ?? [])
    const breadcrumbData = crumbs.length
      ? {
          '@type': 'BreadcrumbList',
          itemListElement: crumbs.map((item, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: item.name,
            item: `${siteUrl.value}${withLocalePrefix(stripLocalePrefix(item.path), isHant.value)}`,
          })),
        }
      : null
    if (!data && !breadcrumbData) return ''
    let payload: unknown = data
    if (breadcrumbData) {
      if (!data) {
        payload = { '@context': 'https://schema.org', ...breadcrumbData }
      } else {
        const { '@context': _context, ...rest } = data
        payload = { '@context': 'https://schema.org', '@graph': [rest, breadcrumbData] }
      }
    }
    // 防止内容中出现 </script> 截断标签
    return JSON.stringify(payload).replace(/</g, '\\u003c')
  })

  useHead(() => {
    const meta: Record<string, string>[] = [
      { name: 'description', content: description.value },
      { name: 'robots', content: noindex.value ? 'noindex,nofollow' : 'index,follow' },
      { property: 'og:site_name', content: t('site.name') },
      { property: 'og:locale', content: isHant.value ? 'zh_TW' : 'zh_CN' },
      { property: 'og:locale:alternate', content: isHant.value ? 'zh_CN' : 'zh_TW' },
      { property: 'og:title', content: fullTitle.value },
      { property: 'og:description', content: description.value },
      { property: 'og:type', content: toValue(options.type) || 'website' },
      { property: 'og:image', content: imageUrl.value },
      { property: 'og:image:width', content: '1200' },
      { property: 'og:image:height', content: '630' },
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:title', content: fullTitle.value },
      { name: 'twitter:description', content: description.value },
      { name: 'twitter:image', content: imageUrl.value },
    ]
    if (!noindex.value) {
      meta.push({ property: 'og:url', content: canonicalUrl.value })
    }

    const links = [
      ...(noindex.value ? [] : [{ rel: 'canonical', href: canonicalUrl.value }]),
      ...alternateLinks.value,
    ]

    return {
      htmlAttrs: { lang: isHant.value ? 'zh-TW' : 'zh-CN' },
      title: fullTitle.value,
      titleTemplate: '%s',
      link: links,
      meta,
      script: jsonLdText.value ? [{ type: 'application/ld+json', innerHTML: jsonLdText.value }] : [],
    }
  })
}
