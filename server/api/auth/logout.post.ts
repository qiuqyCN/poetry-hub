export default defineEventHandler((event) => {
  destroySession(event)
  return { data: { ok: true } }
})
