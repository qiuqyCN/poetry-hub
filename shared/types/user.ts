import type { Poem } from './poetry'

export interface SessionUser {
  id: number
  username: string
  email: string
  nickname: string
  createdAt: number
}

export interface SessionUserResponse {
  data: SessionUser | null
}

export interface FavoriteEntry {
  key: string
  poem: Poem
  createdAt: number
}

export interface HistoryEntry {
  key: string
  poem: Poem
  viewedAt: number
}

export interface NoteEntry {
  key: string
  poem: Poem
  content: string
  createdAt: number
  updatedAt: number
}

export interface Overview {
  favorites: number
  notes: number
  histories: number
}

export interface OverviewResponse {
  data: Overview
}

export interface FavoriteListResponse {
  data: FavoriteEntry[]
  pagination: import('./poetry').Pagination
}

export interface HistoryListResponse {
  data: HistoryEntry[]
  pagination: import('./poetry').Pagination
}

export interface NoteListResponse {
  data: NoteEntry[]
  pagination: import('./poetry').Pagination
}

export interface PoemState {
  favorited: boolean
  note: NoteEntry | null
}
