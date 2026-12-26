import type {
  AuthorDetailResponse,
  AuthorListResponse,
  DynastyListResponse,
  PoemListQuery,
  PoemListResponse,
  PoemResponse,
  PoemSearchQuery,
  PoetryTypeListResponse,
  StatisticsResponse,
} from '#shared/types/poetry'

/** 前端统一走 Nitro 代理，服务端地址只存在于服务端 */
export function usePoetryApi() {
  return {
    poems: (query: PoemListQuery = {}) =>
      $fetch<PoemListResponse>('/api/poetry/poems', { query }),

    random: (query: { char?: string; author?: string; dynasty?: string; type_name?: string } = {}) =>
      $fetch<PoemResponse>('/api/poetry/random', { query }),

    search: (query: PoemSearchQuery) =>
      $fetch<PoemListResponse>('/api/poetry/search', { query }),

    semantic: (query: { q: string; limit?: number }) =>
      $fetch<PoemListResponse>('/api/poetry/semantic', { query }),

    authors: (query: { page?: number; page_size?: number } = {}) =>
      $fetch<AuthorListResponse>('/api/poetry/authors', { query }),

    author: (id: number | string) =>
      $fetch<AuthorDetailResponse>(`/api/poetry/authors/${id}`),

    dynasties: () =>
      $fetch<DynastyListResponse>('/api/poetry/dynasties'),

    types: () =>
      $fetch<PoetryTypeListResponse>('/api/poetry/types'),

    stats: () =>
      $fetch<StatisticsResponse>('/api/poetry/stats'),
  }
}
