/**
 * 游标分页：上游 /poems 用 after 游标翻页，无法直接跳页，
 * 所以在本地记录来路游标，用于「上一页」。
 */
export function useCursorPager() {
  const route = useRoute()
  const router = useRouter()

  const cursors = ref<string[]>([])

  function pushQuery(patch: Record<string, string | undefined>) {
    const query: Record<string, string> = {}
    for (const [key, value] of Object.entries(route.query)) {
      if (typeof value === 'string' && value !== '') query[key] = value
    }
    for (const [key, value] of Object.entries(patch)) {
      if (value === undefined || value === '') delete query[key]
      else query[key] = value
    }
    void router.push({ path: route.path, query })
  }

  function goNext(cursor?: string) {
    if (!cursor) return
    const current = typeof route.query.after === 'string' ? route.query.after : ''
    cursors.value = [...cursors.value, current]
    pushQuery({ after: cursor })
  }

  function goPrev() {
    if (!cursors.value.length) return
    const stack = [...cursors.value]
    const cursor = stack.pop() ?? ''
    cursors.value = stack
    pushQuery({ after: cursor })
  }

  function resetCursors() {
    cursors.value = []
  }

  return {
    hasPrev: computed(() => cursors.value.length > 0),
    goNext,
    goPrev,
    resetCursors,
    pushQuery,
  }
}
