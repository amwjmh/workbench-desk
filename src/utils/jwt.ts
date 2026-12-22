export interface JwtPayload {
  sub?: string
  sid?: string
  type?: string
  jti?: string
  iat?: number
  exp?: number
}

/** 解析 JWT payload（仅用于读取过期时间与用户 ID，不校验签名） */
export function decodeJwt(token: string): JwtPayload | null {
  try {
    const payload = token.split('.')[1]
    if (!payload) return null
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=')
    const json = decodeURIComponent(
      Array.from(atob(padded))
        .map((char) => `%${char.charCodeAt(0).toString(16).padStart(2, '0')}`)
        .join(''),
    )
    return JSON.parse(json) as JwtPayload
  } catch {
    return null
  }
}

/** 判断 token 是否已过期（skewSeconds 为提前判定的缓冲秒数） */
export function isTokenExpired(token: string, skewSeconds = 0): boolean {
  const payload = decodeJwt(token)
  if (!payload?.exp) return true
  return payload.exp * 1000 <= Date.now() + skewSeconds * 1000
}
