import type { SessionUser, SessionUserResponse } from '#shared/types/user'

/** 全局登录态：布局与页面共用，SSR 时自动携带请求 Cookie */
export function useAuth() {
  const user = useState<SessionUser | null>('auth-user', () => null)
  const loaded = useState<boolean>('auth-loaded', () => false)
  const requestFetch = useRequestFetch()

  async function load(force = false) {
    if (loaded.value && !force) return user.value
    try {
      const res = await requestFetch<SessionUserResponse>('/api/auth/me')
      user.value = res?.data ?? null
    } catch {
      user.value = null
    } finally {
      loaded.value = true
    }
    return user.value
  }

  function setUser(value: SessionUser | null) {
    user.value = value
    loaded.value = true
  }

  async function logout() {
    try {
      await $fetch('/api/auth/logout', { method: 'POST' })
    } finally {
      setUser(null)
    }
  }

  return { user, loaded, load, setUser, logout }
}

/** 从 $fetch 抛出的错误里取中文提示 */
export function authErrorMessage(error: unknown, fallback = '操作失败，请稍后再试') {
  const err = error as { data?: { message?: string }; statusMessage?: string }
  return err?.data?.message || err?.statusMessage || fallback
}
