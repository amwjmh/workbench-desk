import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import type { Component } from 'vue'
import { authStore } from '@/stores/auth'
import { menuStore } from '@/stores/menu'
import type { MenuItem } from '@/types/permission'

declare module 'vue-router' {
  interface RouteMeta {
    /** 是否为公开页面（无需登录即可访问） */
    public?: boolean
    requiresAuth?: boolean
    title?: string
  }
}

const routes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'login',
    component: () => import('@/views/login/LoginView.vue'),
    meta: { public: true, title: '登录' },
  },
  {
    path: '/',
    name: 'layout',
    component: () => import('@/layouts/BasicLayout.vue'),
    meta: { requiresAuth: true },
    children: [
      {
        path: '',
        name: 'dashboard',
        component: () => import('@/views/dashboard/DashboardView.vue'),
        meta: { requiresAuth: true, title: '工作台' },
      },
      {
        path: ':pathMatch(.*)*',
        name: 'menu-page',
        component: () => import('@/views/menu/MenuPageView.vue'),
        meta: { requiresAuth: true },
      },
    ],
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

/** 仅允许站内相对路径回跳，避免开放重定向 */
export function resolveRedirect(value: unknown): string {
  if (typeof value === 'string' && value.startsWith('/') && !value.startsWith('//')) {
    return value
  }
  return '/'
}

// ---------- 基于菜单权限的动态路由 ----------

/**
 * 菜单路径 → 页面组件映射：
 * 命中的菜单加载真实业务页面，未命中的回落到菜单信息占位页
 */
const viewMap: Record<string, () => Promise<Component>> = {
  // 数据库菜单「用户管理」（system:user）的 menuUrl 为 /admin/users
  '/admin/users': () => import('@/views/user/UserManagementView.vue'),
  // 数据库菜单「角色管理」（system:role）的 menuUrl 为 /admin/roles
  '/admin/roles': () => import('@/views/role/RoleManagementView.vue'),
  // 数据库菜单「权限管理」（system:permission）的 menuUrl 为 /admin/permissions
  '/admin/permissions': () => import('@/views/permission/PermissionManagementView.vue'),
  // 数据库菜单「团队管理」（system:team）的 menuUrl 为 /admin/teams
  '/admin/teams': () => import('@/views/team/TeamManagementView.vue'),
}

/** 已注册的动态路由名称（移除时使用） */
const dynamicRouteNames: string[] = []
/** 动态路由所属用户，切换账号后重建 */
let dynamicOwnerId: string | null = null
/** 当前用户动态路由注册失败标记，避免导航守卫反复重试造成循环 */
let failedOwnerId: string | null = null

function normalizePath(path: string): string {
  const trimmed = path.trim()
  if (trimmed.length > 1) return trimmed.replace(/\/+$/, '')
  return trimmed
}

/** 深度优先收集菜单树中带路径的节点，同路径仅保留首个 */
function collectMenuUrls(nodes: MenuItem[], result = new Map<string, MenuItem>()): Map<string, MenuItem> {
  for (const node of nodes) {
    if (node.menuUrl && node.status !== 0) {
      const url = normalizePath(node.menuUrl)
      if (url && url !== '/' && !result.has(url)) result.set(url, node)
    }
    if (node.children?.length) collectMenuUrls(node.children, result)
  }
  return result
}

function removeDynamicRoutes() {
  for (const name of dynamicRouteNames.splice(0)) {
    if (router.hasRoute(name)) router.removeRoute(name)
  }
  dynamicOwnerId = null
}

/** 退出登录 / 切换账号时清理动态路由，下次登录按新用户菜单重建 */
export function resetDynamicRoutes() {
  removeDynamicRoutes()
  failedOwnerId = null
}

/** 按当前用户菜单权限注册动态路由（已注册且用户未变化时跳过） */
async function registerDynamicRoutes(): Promise<void> {
  const userId = authStore.userId
  if (!userId) return
  if (dynamicOwnerId === userId) return
  removeDynamicRoutes()
  const menus = await menuStore.loadMenus()
  for (const [url, node] of collectMenuUrls(menus)) {
    const name = `menu-${node.id}`
    if (router.hasRoute(name)) continue
    router.addRoute('layout', {
      path: url,
      name,
      component: viewMap[url] ?? (() => import('@/views/menu/MenuPageView.vue')),
      meta: { requiresAuth: true, title: node.permissionName },
    })
    dynamicRouteNames.push(name)
  }
  dynamicOwnerId = userId
}

router.beforeEach(async (to) => {
  const loggedIn = authStore.hasValidSession()

  if (!to.meta.public && !loggedIn) {
    resetDynamicRoutes()
    return {
      name: 'login',
      query: to.fullPath && to.fullPath !== '/' ? { redirect: to.fullPath } : {},
    }
  }

  if (to.name === 'login' && loggedIn) {
    return resolveRedirect(to.query.redirect)
  }

  // 动态路由未就绪时先按菜单权限注册，再重新触发一次导航以参与匹配
  const userId = authStore.userId
  if (userId && dynamicOwnerId !== userId && failedOwnerId !== userId) {
    try {
      await registerDynamicRoutes()
      return to.fullPath
    } catch {
      // 菜单加载失败：标记当前用户，占位路由兜底展示
      failedOwnerId = userId
    }
  }

  return true
})

router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} - Workbench Desk` : 'Workbench Desk'
})

export default router
