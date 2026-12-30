import { normalizePoetryLang } from '../../utils/poemDb'

export default defineEventHandler((event) => {
  const user = requireUser(event)
  const lang = normalizePoetryLang(getQuery(event).lang)
  const { page, pageSize, offset } = getPaging(event, 12)
  const db = useDb()
  const total = countRows('notes', user.id)
  const rows = db.prepare(`
    SELECT poem_key, poem_json, content, created_at, updated_at
    FROM notes
    WHERE user_id = ?
    ORDER BY updated_at DESC
    LIMIT ? OFFSET ?
  `).all(user.id, pageSize, offset) as unknown as NoteRow[]

  return {
    data: rows.map(row => mapNote(row, lang)),
    pagination: pagingMeta(page, pageSize, total),
  }
})
