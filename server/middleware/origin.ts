/** 写接口校验 Origin 与 Host 一致，降低跨站请求伪造风险 */
export default defineEventHandler((event) => {
  const method = event.method.toUpperCase()
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return

  const origin = getHeader(event, 'origin')
  if (!origin) return

  const host = getHeader(event, 'host')
  let originHost = ''
  try {
    originHost = new URL(origin).host
  } catch {
    originHost = ''
  }

  if (!host || originHost !== host) {
    throw createError({
      statusCode: 403,
      statusMessage: '请求来源无效',
      message: '请求来源无效',
    })
  }
})
