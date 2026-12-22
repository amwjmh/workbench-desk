import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { authStore } from '@/stores/auth'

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

router.beforeEach((to) => {
  const loggedIn = authStore.hasValidSession()

  if (!to.meta.public && !loggedIn) {
    return {
      name: 'login',
      query: to.fullPath && to.fullPath !== '/' ? { redirect: to.fullPath } : {},
    }
  }

  if (to.name === 'login' && loggedIn) {
    return resolveRedirect(to.query.redirect)
  }

  return true
})

router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} - Workbench Desk` : 'Workbench Desk'
})

export default router
