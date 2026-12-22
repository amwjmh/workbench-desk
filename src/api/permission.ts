import { get, post, patch, del } from '@/utils/request'
import type {
  AssignPermissionsPayload,
  CreatePermissionPayload,
  MenuItem,
  PermissionRecord,
  PermissionTreeNode,
  UpdatePermissionPayload,
} from '@/types/permission'

/** 查询当前用户菜单树（聚合角色权限与直接授权，type=1）：GET /permission/my/menus */
export function getMyMenus() {
  return get<MenuItem[]>('/permission/my/menus')
}

/** 查询当前用户权限编码集合（角色权限 ∪ 直接授权，供按钮显隐）：GET /permission/my/codes */
export function getMyPermissionCodes() {
  return get<string[]>('/permission/my/codes')
}

/** 查询全量权限树（含菜单/按钮/接口三类节点，软删除节点不输出）：GET /permission/tree */
export function getPermissionTree() {
  return get<PermissionTreeNode[]>('/permission/tree')
}

/** 创建权限（permissionCode 全局唯一，ID 由后端雪花算法生成）：POST /permission */
export function createPermission(payload: CreatePermissionPayload) {
  return post<PermissionRecord>('/permission', payload)
}

/** 更新权限（只更新传入的字段）：PATCH /permission/:id */
export function updatePermission(id: string, payload: UpdatePermissionPayload) {
  return patch<PermissionRecord>(`/permission/${encodeURIComponent(id)}`, payload)
}

/**
 * 删除权限（软删除）：DELETE /permission/:id
 * 仍被角色或用户持有时后端拒绝删除，需先解除授权
 */
export function deletePermission(id: string) {
  return del<void>(`/permission/${encodeURIComponent(id)}`)
}

/** 查询角色持有的权限列表：GET /permission/role/:roleId */
export function getRolePermissions(roleId: string) {
  return get<PermissionRecord[]>(`/permission/role/${encodeURIComponent(roleId)}`)
}

/** 分配角色权限（全量覆盖式）：POST /permission/role/:roleId */
export function assignRolePermissions(roleId: string, payload: AssignPermissionsPayload) {
  return post<PermissionRecord[]>(`/permission/role/${encodeURIComponent(roleId)}`, payload)
}

/** 查询用户直接授权的权限（仅 kh_user_permission，不含角色聚合）：GET /permission/user/:userId */
export function getUserDirectPermissions(userId: string) {
  return get<PermissionRecord[]>(`/permission/user/${encodeURIComponent(userId)}`)
}

/** 分配用户直接授权（全量覆盖式，不经过角色）：POST /permission/user/:userId */
export function assignUserPermissions(userId: string, payload: AssignPermissionsPayload) {
  return post<PermissionRecord[]>(`/permission/user/${encodeURIComponent(userId)}`, payload)
}
