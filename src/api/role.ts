import { get, post, patch, del } from '@/utils/request'
import type {
  AssignUserRolesPayload,
  CreateRolePayload,
  RoleRecord,
  UpdateRolePayload,
} from '@/types/role'

/** 查询所有角色：GET /role */
export function getRoles() {
  return get<RoleRecord[]>('/role')
}

/** 查询单个角色：GET /role/:id */
export function getRoleInfo(id: string) {
  return get<RoleRecord>(`/role/${encodeURIComponent(id)}`)
}

/** 创建角色（roleCode 全局唯一，ID 由后端雪花算法生成）：POST /role */
export function createRole(payload: CreateRolePayload) {
  return post<RoleRecord>('/role', payload)
}

/** 更新角色（只更新传入的字段）：PATCH /role/:id */
export function updateRole(id: string, payload: UpdateRolePayload) {
  return patch<RoleRecord>(`/role/${encodeURIComponent(id)}`, payload)
}

/** 删除角色（物理删除并同步清理用户-角色关联）：DELETE /role/:id */
export function deleteRole(id: string) {
  return del<void>(`/role/${encodeURIComponent(id)}`)
}

/** 查询指定用户拥有的全部角色：GET /role/user/:userId */
export function getUserRoles(userId: string) {
  return get<RoleRecord[]>(`/role/user/${encodeURIComponent(userId)}`)
}

/** 分配用户角色（全量覆盖该用户已有角色）：POST /role/user/:userId */
export function assignUserRoles(userId: string, payload: AssignUserRolesPayload) {
  return post<RoleRecord[]>(`/role/user/${encodeURIComponent(userId)}`, payload)
}

/** 移除用户的单个角色关联：DELETE /role/user/:userId/:roleId */
export function removeUserRole(userId: string, roleId: string) {
  return del<void>(
    `/role/user/${encodeURIComponent(userId)}/${encodeURIComponent(roleId)}`,
  )
}
