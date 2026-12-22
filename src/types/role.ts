/** 角色记录（GET /role 列表项与 GET /role/:id 返回结构一致，对应 kh_role 表） */
export interface RoleRecord {
  /** 角色ID（雪花字符串） */
  id: string
  /** 角色名称（展示用） */
  roleName: string
  /** 角色编码，全局唯一，如 ROLE_ADMIN */
  roleCode: string
  /** 角色描述 */
  description: string | null
  /** 状态：0 禁用，1 启用 */
  status: number
}

/** 创建角色请求体（POST /role，roleName/roleCode 必填） */
export interface CreateRolePayload {
  /** 角色名称，最长 50 字符 */
  roleName: string
  /** 角色编码，全局唯一，建议大写下划线，最长 50 字符 */
  roleCode: string
  /** 角色描述，最长 200 字符 */
  description?: string
  /** 状态 0 禁用 1 启用 */
  status?: number
}

/** 更新角色请求体（PATCH /role/:id，仅更新传入字段） */
export interface UpdateRolePayload {
  roleName?: string
  roleCode?: string
  description?: string
  status?: number
}

/** 分配用户角色请求体（POST /role/user/:userId，全量覆盖该用户已有角色） */
export interface AssignUserRolesPayload {
  /** 要分配的角色ID列表（雪花字符串） */
  roleIds: string[]
}
