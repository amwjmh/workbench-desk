import { post } from '@/utils/request'
import type { LoginPayload, TokenPair } from '@/types/auth'

/** 用户登录：POST /auth/login */
export function login(payload: LoginPayload) {
  return post<TokenPair>('/auth/login', payload, {
    skipAuth: true,
    skipAuthRefresh: true,
    silent: true,
  })
}

/** 退出当前设备登录：POST /auth/logout */
export function logout() {
  return post<void>('/auth/logout', undefined, { silent: true })
}
