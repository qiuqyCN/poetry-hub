export default defineEventHandler((event) => {
  const user = requireUser(event)
  const query = getQuery(event)
  const key = typeof query.key === 'string' ? query.key.trim() : ''
  if (!key || key.length > 500) throw authError(400, '缺少诗词标识')

  const db = useDb()
  const favorite = db.prepare('SELECT 1 AS ok FROM favorites WHERE user_id = ? AND poem_key = ?').get(user.id, key)
  const noteRow = db.prepare('SELECT poem_key, poem_json, content, created_at, updated_at FROM notes WHERE user_id = ? AND poem_key = ?')
    .get(user.id, key) as unknown as NoteRow | undefined

  return {
    data: {
      favorited: Boolean(favorite),
      note: noteRow ? mapNote(noteRow) : null,
    },
  }
})
