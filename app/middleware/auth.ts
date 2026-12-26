export default defineNuxtRouteMiddleware(async (to) => {
  const auth = useAuth()
  await auth.load()
  if (!auth.user.value) {
    return navigateTo({ path: '/login', query: { redirect: to.fullPath } })
  }
})
