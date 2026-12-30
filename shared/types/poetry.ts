/** 诗词 API 返回结构与上游 openapi.yaml 一一对应 */

export interface Dynasty {
  id: number
  name: string
  name_en?: string | null
  start_year?: number | null
  end_year?: number | null
}

export interface DynastyWithStats extends Dynasty {
  poem_count: number
  author_count: number
}

export interface Author {
  id: number
  name: string
}

export interface AuthorWithStats extends Author {
  dynasty?: string | null
  poem_count: number
}

export interface AuthorDetail extends Author {
  dynasty?: string | null
  description?: string | null
}

export interface PoetryType {
  id: number
  name: string
  category: string
  lines?: number | null
  chars_per_line?: number | null
  description?: string | null
}

export interface PoetryTypeWithStats extends PoetryType {
  poem_count: number
}

export interface Poem {
  /** 本地诗词库中的稳定 ID，简繁数据共用同一 ID */
  id: number
  title: string
  content: string[]
  author: Author | null
  dynasty: Dynasty | null
  type: PoetryType | null
}

export type PoetryLang = 'zh-Hans' | 'zh-Hant'

export interface Pagination {
  page?: number
  page_size: number
  total: number
  total_pages?: number
  has_next_page?: boolean
  next_cursor?: string
}

export interface PoemListResponse {
  data: Poem[]
  pagination: Pagination
}

export interface PoemResponse {
  data: Poem
}

export interface AuthorListResponse {
  data: AuthorWithStats[]
  pagination: Pagination
}

export interface AuthorDetailResponse {
  data: AuthorDetail
}

export interface DynastyListResponse {
  data: DynastyWithStats[]
}

export interface PoetryTypeListResponse {
  data: PoetryTypeWithStats[]
}

export interface Statistics {
  total_poems: number
  total_authors: number
  total_dynasties: number
  poems_by_dynasty: DynastyWithStats[]
  poems_by_type: PoetryTypeWithStats[]
}

export interface StatisticsResponse {
  data: Statistics
}

export type SearchScope = 'all' | 'title' | 'content' | 'author'

export interface PoemListQuery {
  page?: number
  page_size?: number
  after?: string
  author?: string
  author_id?: number
  dynasty?: string
  dynasty_id?: number
  type_id?: number
  type_name?: string
  q?: string
  scope?: 'all' | 'title' | 'content'
  lang?: PoetryLang
}

export interface PoemSearchQuery {
  q: string
  type?: SearchScope
  page?: number
  page_size?: number
  dynasty?: string
  dynasty_id?: number
  lang?: PoetryLang
}
