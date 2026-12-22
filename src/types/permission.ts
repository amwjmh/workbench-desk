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
