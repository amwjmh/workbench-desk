import { reactive } from 'vue'
import { getMyMenus } from '@/api/permission'
import { authStore } from '@/stores/auth'
import type { MenuItem } from '@/types/permission'

interface MenuState {
  /** 接口返回的菜单树（仅包含当前用户有权限访问的菜单） */
  menus: MenuItem[]
  loading: boolean
  loaded: boolean
  error: string
  /** 菜单所属用户，切换账号后自动失效 */
  owner: string | null
}

const state = reactive<MenuState>({
  menus: [],
  loading: false,
  loaded: false,
  error: '',
  owner: null,
})

let pending: Promise<MenuItem[]> | null = null

/** 补全 children 数组，保持接口返回的顺序与字段不变 */
function normalize(nodes: MenuItem[]): MenuItem[] {
  return nodes.map((node) => ({
    ...node,
    children: Array.isArray(node.children) ? normalize(node.children) : [],
  }))
}

function normalizePath(path: string): string {
  const trimmed = path.trim()
  if (trimmed.length > 1) return trimmed.replace(/\/+$/, '')
  return trimmed
}

function searchMenu(nodes: MenuItem[], path: string): MenuItem | undefined {
  const target = normalizePath(path)
  for (const node of nodes) {
    if (node.menuUrl && normalizePath(node.menuUrl) === target) return node
    if (node.children?.length) {
      const found = searchMenu(node.children, path)
      if (found) return found
    }
  }
  return undefined
}

export const menuStore = {
  get menus() {
    return state.menus
  },
  get loading() {
    return state.loading
  },
  get loaded() {
    return state.loaded
  },
  get error() {
    return state.error
  },

  /** 加载当前用户菜单树，已加载且用户未变化时复用缓存 */
  loadMenus(): Promise<MenuItem[]> {
    const owner = authStore.userId
    if (state.loaded && state.owner === owner) {
      return Promise.resolve(state.menus)
    }
    if (pending && state.owner === owner) {
      return pending
    }
    if (state.owner !== owner) {
      state.menus = []
      state.loaded = false
      state.error = ''
    }
    state.owner = owner
    state.loading = true
    state.error = ''
    const request = getMyMenus()
      .then((data) => {
        // 仅接受当前用户请求的结果，避免切换账号后旧请求回填
        if (state.owner !== owner) return state.menus
        state.menus = normalize(Array.isArray(data) ? data : [])
        state.loaded = true
        return state.menus
      })
      .catch((error: unknown) => {
        state.error = error instanceof Error ? error.message : '菜单加载失败'
        throw error
      })
      .finally(() => {
        if (pending === request) {
          state.loading = false
          pending = null
        }
      })
    pending = request
    return request
  },

  /** 在菜单树中按路径查找菜单节点 */
  findByPath(path: string): MenuItem | undefined {
    return searchMenu(state.menus, path)
  },

  /** 清空菜单缓存（退出登录时调用） */
  reset() {
    state.menus = []
    state.loading = false
    state.loaded = false
    state.error = ''
    state.owner = null
    pending = null
  },
}
