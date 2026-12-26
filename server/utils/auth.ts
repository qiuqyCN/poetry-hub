import type { H3Event } from 'h3'
import { createError, deleteCookie, getCookie, setCookie } from 'h3'
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import type { SessionUser } from '#shared/types/user'
import { useDb } from './db'

export const SESSION_COOKIE = 'ph_session'
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000
const SALT_LENGTH = 16
const KEY_LENGTH = 64

interface UserRow {
  id: number
  username: string
  email: string
  nickname: string
  password_hash?: string
  created_at: number
}

export function toSessionUser(row: UserRow): SessionUser {
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    nickname: row.nickname,
    createdAt: row.created_at,
  }
}

export function sha256(value: string) {
  return createHash('sha256').update(value).digest('hex')
}

export function hashPassword(password: string) {
  const salt = randomBytes(SALT_LENGTH).toString('hex')
  const derived = scryptSync(password, salt, KEY_LENGTH).toString('hex')
  return `scrypt$${salt}$${derived}`
}

export function verifyPassword(password: string, stored: string) {
  const parts = stored.split('$')
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false
  const [, salt, hash] = parts
  const derived = scryptSync(password, salt, KEY_LENGTH)
  const expected = Buffer.from(hash, 'hex')
  return derived.length === expected.length && timingSafeEqual(derived, expected)
}

export function authError(statusCode: number, message: string) {
  return createError({ statusCode, statusMessage: message, message })
}

export function createSession(event: H3Event, userId: number) {
  const db = useDb()
  const token = randomBytes(32).toString('base64url')
  const now = Date.now()
  const expiresAt = now + SESSION_TTL_MS

  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now)
  db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)')
    .run(sha256(token), userId, expiresAt, now)

  setCookie(event, SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  })
}

export function destroySession(event: H3Event) {
  const token = getCookie(event, SESSION_COOKIE)
  if (token) {
    useDb().prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token))
  }
  deleteCookie(event, SESSION_COOKIE, { path: '/' })
}

export function revokeOtherSessions(userId: number, keepToken?: string) {
  const db = useDb()
  if (keepToken) {
    db.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?').run(userId, sha256(keepToken))
  } else {
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId)
  }
}

export function getSessionToken(event: H3Event) {
  return getCookie(event, SESSION_COOKIE) ?? ''
}

export function getSessionUser(event: H3Event): SessionUser | null {
  const token = getCookie(event, SESSION_COOKIE)
  if (!token) return null

  const row = useDb().prepare(`
    SELECT u.id, u.username, u.email, u.nickname, u.created_at
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ?
  `).get(sha256(token), Date.now()) as unknown as UserRow | undefined

  return row ? toSessionUser(row) : null
}

export function requireUser(event: H3Event): SessionUser {
  const user = getSessionUser(event)
  if (!user) throw authError(401, '请先登录')
  return user
}

export function findUserByUsername(username: string) {
  return useDb().prepare('SELECT * FROM users WHERE username = ? COLLATE NOCASE')
    .get(username) as unknown as UserRow | undefined
}

export function findUserByEmail(email: string) {
  return useDb().prepare('SELECT * FROM users WHERE email = ? COLLATE NOCASE')
    .get(email.toLowerCase()) as unknown as UserRow | undefined
}
