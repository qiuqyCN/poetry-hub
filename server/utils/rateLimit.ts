import type { H3Event } from 'h3'
import { createError, getRequestIP } from 'h3'

interface Bucket {
  count: number
  resetAt: number
}

const buckets = new Map<string, Bucket>()

/** 按操作类型 + 身份标识的简易内存限流 */
export function enforceRateLimitFor(identity: string, action: string, limit = 10, windowMs = 60_000, message = '操作过于频繁，请稍后再试') {
  const key = `${action}:${identity || 'local'}`
  const now = Date.now()
  const entry = buckets.get(key)

  if (!entry || entry.resetAt <= now) {
    if (buckets.size > 2000) {
      for (const [bucketKey, bucket] of buckets) {
        if (bucket.resetAt <= now) buckets.delete(bucketKey)
      }
    }
    buckets.set(key, { count: 1, resetAt: now + windowMs })
    return
  }

  entry.count += 1
  if (entry.count > limit) {
    throw createError({
      statusCode: 429,
      statusMessage: message,
      message,
    })
  }
}

/** 按操作类型 + IP 的简易内存限流，防止登录、注册、找回密码被暴力尝试 */
export function enforceRateLimit(event: H3Event, action: string, limit = 10, windowMs = 60_000, message?: string) {
  const ip = getRequestIP(event, { xForwardedFor: true }) || 'local'
  enforceRateLimitFor(ip, action, limit, windowMs, message)
}
