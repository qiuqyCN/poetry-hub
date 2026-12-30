import { normalizePoetryLang } from '../../utils/poemDb'

export default defineEventHandler((event) => {
  const user = requireUser(event)
  const lang = normalizePoetryLang(getQuery(event).lang)
  const { page, pageSize, offset } = getPaging(event, 20)
  const db = useDb()
  const total = countRows('histories', user.id)
  const rows = db.prepare(`
    SELECT poem_key, poem_json, viewed_at
    FROM histories
    WHERE user_id = ?
    ORDER BY viewed_at DESC
    LIMIT ? OFFSET ?
  `).all(user.id, pageSize, offset) as unknown as HistoryRow[]

  return {
    data: rows.map(row => mapHistory(row, lang)),
    pagination: pagingMeta(page, pageSize, total),
  }
})
