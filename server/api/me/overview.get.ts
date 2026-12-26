export default defineEventHandler((event) => {
  const user = requireUser(event)
  return {
    data: {
      favorites: countRows('favorites', user.id),
      notes: countRows('notes', user.id),
      histories: countRows('histories', user.id),
    },
  }
})
