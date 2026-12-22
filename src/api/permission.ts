import { get } from '@/utils/request'
import type { MenuItem } from '@/types/permission'

/** 查询当前用户菜单树：GET /permission/my/menus */
export function getMyMenus() {
  return get<MenuItem[]>('/permission/my/menus')
}
