import tailwindcss from '@tailwindcss/vite'

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: ['shadcn-nuxt', '@nuxtjs/i18n'],
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  css: ['~/assets/css/tailwind.css'],
  vite: {
    plugins: [
      tailwindcss(),
    ],
  },
  runtimeConfig: {
    public: {
      // 站点公开地址，用于 canonical、分享链接与结构化数据；生产可通过 NUXT_PUBLIC_SITE_URL 覆盖
      siteUrl: process.env.PUBLIC_SITE_URL || 'http://localhost:3000',
      // Umami 统计脚本；通过 NUXT_PUBLIC_UMAMI_SCRIPT_URL / NUXT_PUBLIC_UMAMI_WEBSITE_ID 配置，留空则不加载
      umamiScriptUrl: process.env.NUXT_PUBLIC_UMAMI_SCRIPT_URL || '',
      umamiWebsiteId: process.env.NUXT_PUBLIC_UMAMI_WEBSITE_ID || '',
    },
  },
  i18n: {
    locales: [
      { code: 'zh-Hans', language: 'zh-CN', name: '简体中文', file: 'zh-Hans.json' },
      { code: 'zh-Hant', language: 'zh-TW', name: '繁體中文', file: 'zh-Hant.json' },
    ],
    defaultLocale: 'zh-Hans',
    strategy: 'prefix_except_default',
    langDir: 'locales',
    detectBrowserLanguage: {
      useCookie: true,
      cookieKey: 'poetry-lang',
      redirectOn: 'root',
    },
  },
  app: {
    head: {
      htmlAttrs: { lang: 'zh-CN' },
      title: '诗词文库',
      titleTemplate: '%s · 诗词文库',
      link: [
        { rel: 'icon', href: '/favicon.ico', sizes: 'any' },
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/favicon-32x32.png' },
        { rel: 'icon', type: 'image/png', sizes: '16x16', href: '/favicon-16x16.png' },
        { rel: 'apple-touch-icon', sizes: '180x180', href: '/apple-touch-icon.png' },
        { rel: 'manifest', href: '/site.webmanifest' },
      ],
      meta: [
        {
          name: 'description',
          content: '诗词文库收录三十四万首中国古典诗词，可按朝代、体裁、作者浏览，支持全文检索、飞花令与 AI 译文赏析。',
        },
        { name: 'theme-color', content: '#f3eee3' },
      ],
    },
  },
  shadcn: {
    /**
     * Prefix for all the imported component.
     * @default "Ui"
     */
    prefix: '',
    /**
     * Directory that the component lives in.
     * Will respect the Nuxt aliases.
     * @link https://nuxt.com/docs/api/nuxt-config#alias
     * @default "@/components/ui"
     */
    componentDir: '@/components/ui'
  }
})
