export default defineEventHandler((event) => {
  return { data: getSessionUser(event) }
})
