import { get, post, patch, del } from '@/utils/request'
import type { UserInfo } from '@/types/auth'
import type { CreateUserPayload, UpdateUserPayload, UserRecord } from '@/types/user'

/** 查询所有用户（仅返回未软删除用户）：GET /user */
export function getUsers() {
  return get<UserRecord[]>('/user')
}

/** 查询单个用户信息：GET /user/:id */
export function getUserInfo(id: string) {
  return get<UserInfo>(`/user/${encodeURIComponent(id)}`)
}

/** 创建用户（用户名与邮箱需唯一，ID 由后端雪花算法生成）：POST /user */
export function createUser(payload: CreateUserPayload) {
  return post<UserRecord>('/user', payload)
}

/** 更新用户（只更新传入的字段）：PATCH /user/:id */
export function updateUser(id: string, payload: UpdateUserPayload) {
  return patch<UserRecord>(`/user/${encodeURIComponent(id)}`, payload)
}

/** 删除用户（软删除，仅标记 deleted 不物理移除）：DELETE /user/:id */
export function deleteUser(id: string) {
  return del<void>(`/user/${encodeURIComponent(id)}`)
}
