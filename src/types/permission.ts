/** 当前用户菜单树节点（GET /permission/my/menus） */
export interface MenuItem {
  /** 权限 ID（雪花字符串） */
  id: string
  /** 父权限 ID，'0' 为根 */
  parentId: string
  /** 权限名称（菜单展示文案） */
  permissionName: string
  /** 权限编码 */
  permissionCode: string
  /** 菜单路径 */
  menuUrl?: string | null
  /** 图标名称（对应 @ant-design/icons-vue 组件名） */
  icon?: string | null
  /** 排序 */
  sort?: number
  /** 状态：0 禁用，1 启用 */
  status?: number
  /** 子菜单 */
  children?: MenuItem[]
}

/** 权限类型：1 菜单 2 按钮 3 接口（与后端 PERMISSION_TYPE 常量一致） */
export type PermissionType = 1 | 2 | 3

/** 接口权限的 HTTP 方法（type=3 时填写，ALL 匹配任意方法） */
export type PermissionHttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'ALL'

/** 权限类型展示映射：1 菜单 2 按钮 3 接口 */
export const PERMISSION_TYPE_META: Record<PermissionType, { label: string; color: string }> = {
  1: { label: '菜单', color: 'blue' },
  2: { label: '按钮', color: 'gold' },
  3: { label: '接口', color: 'purple' },
}

/** 权限记录（GET /permission/tree 列表项、GET /permission/role/:roleId 等返回结构一致，对应 kh_permission 表） */
export interface PermissionRecord {
  /** 权限ID（雪花字符串） */
  id: string
  /** 父权限ID，'0' 为根 */
  parentId: string
  /** 权限名称 */
  permissionName: string
  /** 权限编码，全局唯一，小写冒号分层（如 document:create） */
  permissionCode: string
  /** 权限类型 1 菜单 2 按钮 3 接口 */
  permissionType: PermissionType
  /** 菜单路径（type=1 时填写） */
  menuUrl: string | null
  /** 接口 URL 模式（type=3 时填写），** 前缀匹配，:id 单段占位 */
  apiUrl: string | null
  /** HTTP 方法（type=3 时填写） */
  method: PermissionHttpMethod | null
  /** 图标（菜单权限用，@ant-design/icons-vue 组件名） */
  icon: string | null
  /** 排序 */
  sort: number
  /** 状态 0 禁用 1 启用 */
  status: number
}

/** 全量权限树节点（GET /permission/tree） */
export interface PermissionTreeNode extends PermissionRecord {
  children: PermissionTreeNode[]
}

/** 创建权限请求体（POST /permission，三个字段必填） */
export interface CreatePermissionPayload {
  /** 权限名称，最长 50 字符 */
  permissionName: string
  /** 权限编码，全局唯一，小写冒号分层，最长 100 字符 */
  permissionCode: string
  /** 权限类型 1 菜单 2 按钮 3 接口 */
  permissionType: PermissionType
  /** 父权限ID，'0' 为根 */
  parentId?: string
  /** 菜单路径（type=1 时填写），最长 200 字符 */
  menuUrl?: string
  /** 接口 URL 模式（type=3 时填写），最长 500 字符 */
  apiUrl?: string
  /** HTTP 方法（type=3 时填写） */
  method?: PermissionHttpMethod
  /** 图标（菜单权限用） */
  icon?: string
  /** 排序 */
  sort?: number
  /** 状态 0 禁用 1 启用 */
  status?: number
}

/** 更新权限请求体（PATCH /permission/:id，仅更新传入字段） */
export interface UpdatePermissionPayload {
  permissionName?: string
  permissionCode?: string
  permissionType?: PermissionType
  parentId?: string
  menuUrl?: string
  apiUrl?: string
  method?: PermissionHttpMethod
  icon?: string
  sort?: number
  status?: number
}

/** 分配权限请求体（角色权限分配 / 用户直接授权共用，全量覆盖式分配） */
export interface AssignPermissionsPayload {
  /** 权限ID列表（雪花字符串），全量覆盖已有授权 */
  permissionIds: string[]
}
