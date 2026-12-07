import { randomBytes, scrypt as _scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const scrypt = promisify(_scrypt) as (p: string, s: Buffer, n: number) => Promise<Buffer>

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  const key = await scrypt(password, salt, 64)
  return ['scrypt', salt.toString('base64'), key.toString('base64')].join('$')
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [alg, s, k] = stored.split('$')
  if (alg !== 'scrypt' || !s || !k) return false
  const key = await scrypt(password, Buffer.from(s, 'base64'), 64)
  const want = Buffer.from(k, 'base64')
  return want.length === key.length && timingSafeEqual(key, want)
}
