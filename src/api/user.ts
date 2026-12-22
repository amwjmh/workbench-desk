import { get } from '@/utils/request'
import type { UserInfo } from '@/types/auth'

/** 查询单个用户信息：GET /user/:id */
export function getUserInfo(id: string) {
  return get<UserInfo>(`/user/${encodeURIComponent(id)}`)
}
