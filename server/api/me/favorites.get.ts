import { normalizePoetryLang } from '../../utils/poemDb'

export default defineEventHandler((event) => {
  const user = requireUser(event)
  const lang = normalizePoetryLang(getQuery(event).lang)
  const { page, pageSize, offset } = getPaging(event)
  const db = useDb()
  const total = countRows('favorites', user.id)
  const rows = db.prepare(`
    SELECT poem_key, poem_json, created_at
    FROM favorites
    WHERE user_id = ?
    ORDER BY created_at DESC, poem_key ASC
    LIMIT ? OFFSET ?
  `).all(user.id, pageSize, offset) as unknown as FavoriteRow[]

  return {
    data: rows.map(row => mapFavorite(row, lang)),
    pagination: pagingMeta(page, pageSize, total),
  }
})
