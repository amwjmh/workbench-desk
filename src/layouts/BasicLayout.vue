<script setup lang="ts">
import { computed, onMounted, ref, type Component } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { message } from 'ant-design-vue'
import {
  AppstoreOutlined,
  DashboardOutlined,
  DownOutlined,
  FileTextOutlined,
  HomeOutlined,
  KeyOutlined,
  LoadingOutlined,
  LogoutOutlined,
  ProfileOutlined,
  SafetyOutlined,
  SearchOutlined,
  SettingOutlined,
  SolutionOutlined,
  TeamOutlined,
  UserOutlined,
} from '@ant-design/icons-vue'
import { logout } from '@/api/auth'
import { getUserInfo } from '@/api/user'
import AppMenu, { type AppMenuItem } from '@/components/AppMenu.vue'
import AppSidebar from '@/components/AppSidebar.vue'
import { authStore } from '@/stores/auth'
import { menuStore } from '@/stores/menu'
import { resetDynamicRoutes } from '@/router'
import type { MenuItem } from '@/types/permission'

const route = useRoute()
const router = useRouter()
const loggingOut = ref(false)

const user = computed(() => authStore.user)
const displayName = computed(() => user.value?.realName || user.value?.username || '用户')
const avatarChar = computed(() => displayName.value.slice(0, 1).toUpperCase())
const accountName = computed(() => {
  const name = user.value?.username
  return name && name !== displayName.value ? name : ''
})

/** 后端 icon 字段为图标组件名，映射为实际图标组件 */
const iconMap: Record<string, Component> = {
  DashboardOutlined,
  FileTextOutlined,
  SearchOutlined,
  UserOutlined,
  SettingOutlined,
  TeamOutlined,
  AppstoreOutlined,
  HomeOutlined,
  ProfileOutlined,
  SafetyOutlined,
  SolutionOutlined,
  KeyOutlined,
}

/** 兼容后端图标名的常见写法：精确匹配 → 大小写不敏感 → 补全/去掉 Outlined 后缀 */
function resolveIcon(name: string): Component | undefined {
  if (iconMap[name]) return iconMap[name]
  const lower = name.toLowerCase()
  const key = Object.keys(iconMap).find((k) => {
    const candidate = k.toLowerCase()
    return (
      candidate === lower ||
      candidate === `${lower}outlined` ||
      candidate === lower.replace(/outlined$/, '')
    )
  })
  return key ? iconMap[key] : undefined
}

function navigate(path: string) {
  if (!path.startsWith('/')) return
  if (route.path !== path) void router.push(path)
}

function buildMenuItems(nodes: MenuItem[]): AppMenuItem[] {
  return nodes.map((node) => {
    const url = node.menuUrl || ''
    const key = url || `menu:${node.id}`
    const icon = node.icon ? resolveIcon(node.icon) : undefined
    const base: AppMenuItem = {
      key,
      label: node.permissionName,
      icon,
      url: url || undefined,
    }
    if (node.children?.length) {
      return {
        ...base,
        children: buildMenuItems(node.children),
      }
    }
    return base
  })
}

const menuItems = computed(() => buildMenuItems(menuStore.menus))

/** 当前路由对应的菜单项：根路径优先匹配 /dashboard 菜单 */
const activeMenu = computed(() => {
  const matched = menuStore.findByPath(route.path)
  if (matched) return matched
  if (route.path === '/') return menuStore.findByPath('/dashboard')
  return undefined
})

const selectedKeys = computed(() => {
  const url = activeMenu.value?.menuUrl
  return url ? [url] : []
})

function handleMenuSelect(key: string) {
  navigate(key)
}

/** 深度优先查找第一个可跳转的子菜单路由 */
function findFirstMenuUrl(items?: AppMenuItem[]): string | undefined {
  if (!items?.length) return undefined
  for (const item of items) {
    if (item.url) return item.url
    const nested = findFirstMenuUrl(item.children)
    if (nested) return nested
  }
  return undefined
}

function containsKey(item: AppMenuItem, keys: Set<string>): boolean {
  if (keys.has(item.key)) return true
  return item.children?.some((child) => containsKey(child, keys)) ?? false
}

/**
 * 当前路由所属的顶级父菜单：由选中菜单反向推导，
 * 头部点击父菜单（跳转首个子菜单）后自动同步到对应侧边栏
 */
const sidebarParent = computed(() => {
  if (!selectedKeys.value.length) return null
  const keys = new Set(selectedKeys.value)
  return (
    menuItems.value.find((item) => item.children?.length && containsKey(item, keys)) ?? null
  )
})

function handleParentClick(item: AppMenuItem) {
  const firstUrl = findFirstMenuUrl(item.children)
  if (firstUrl) navigate(firstUrl)
}

function handleSidebarSelect(key: string) {
  navigate(key)
}

async function fetchProfile() {
  const userId = authStore.userId
  if (!userId) return
  try {
    const info = await getUserInfo(userId)
    authStore.setUser(info)
  } catch {
    // 401 等认证错误已由响应拦截器统一处理
  }
}

async function handleLogout() {
  if (loggingOut.value) return
  loggingOut.value = true
  try {
    await logout()
  } catch {
    // 登出接口失败时仍然清理本地登录状态
  } finally {
    authStore.clear()
    menuStore.reset()
    resetDynamicRoutes()
    loggingOut.value = false
    message.success('已退出登录')
    await router.replace({ name: 'login' })
  }
}

onMounted(() => {
  void fetchProfile()
  void menuStore.loadMenus().catch(() => {
    // 错误提示已由请求拦截器统一处理
  })
})
</script>

<template>
  <a-layout class="app-layout">
    <a-layout-header class="app-header">
      <span class="brand" @click="navigate('/')">Workbench Desk</span>

      <div class="nav-wrap">
        <AppMenu
          v-if="menuItems.length"
          class="nav-menu"
          :items="menuItems"
          :selected-keys="selectedKeys"
          :active-key="sidebarParent?.key ?? null"
          @select="handleMenuSelect"
          @parent-click="handleParentClick"
        />
        <span v-else-if="menuStore.loading" class="nav-skeleton" aria-hidden="true">
          <span
            v-for="i in 4"
            :key="i"
            class="nav-skeleton__item"
            :class="`nav-skeleton__item--${i}`"
          />
        </span>
        <span v-else class="nav-empty">暂无菜单权限</span>
      </div>

      <a-dropdown class="user-dropdown" :trigger="['click']" placement="bottomRight">
        <button type="button" class="user-trigger" aria-haspopup="true" aria-label="用户菜单">
          <a-avatar class="user-avatar" :size="28">{{ avatarChar }}</a-avatar>
          <span class="user-name">{{ displayName }}</span>
          <DownOutlined class="user-arrow" />
        </button>
        <template #overlay>
          <div class="user-panel">
            <div class="user-panel__info">
              <p class="user-panel__name">{{ displayName }}</p>
              <p v-if="accountName" class="user-panel__account">{{ accountName }}</p>
            </div>
            <div class="user-panel__divider" role="separator" />
            <button
              type="button"
              class="user-panel__logout"
              :disabled="loggingOut"
              @click="handleLogout"
            >
              <LoadingOutlined v-if="loggingOut" spin />
              <LogoutOutlined v-else />
              <span>退出登录</span>
            </button>
          </div>
        </template>
      </a-dropdown>
    </a-layout-header>

    <div class="app-body">
      <AppSidebar
        v-if="sidebarParent"
        :parent="sidebarParent"
        :selected-keys="selectedKeys"
        @select="handleSidebarSelect"
      />

      <a-layout-content class="app-content">
        <router-view />
      </a-layout-content>
    </div>
  </a-layout>
</template>

<style scoped>
.app-layout {
  min-height: 100%;
}

.app-header {
  display: flex;
  align-items: center;
  gap: 24px;
  height: 52px;
  padding: 0 24px;
  background: #ffffff;
  border-bottom: 1px solid #f0f0f0;
}

.brand {
  flex-shrink: 0;
  color: rgba(0, 0, 0, 0.88);
  font-size: 18px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
}

.nav-wrap {
  display: flex;
  flex: 1;
  align-items: center;
  min-width: 0;
}

.nav-menu {
  flex: 0 1 auto;
  min-width: 0;
}

.nav-skeleton {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 48px;
}

.nav-skeleton__item {
  height: 24px;
  border-radius: 6px;
  background: linear-gradient(90deg, #f0f2f5 25%, #e6e8eb 37%, #f0f2f5 63%);
  background-size: 400% 100%;
  animation: nav-skeleton-wave 1.4s ease infinite;
}

.nav-skeleton__item--1 {
  width: 64px;
}

.nav-skeleton__item--2 {
  width: 88px;
}

.nav-skeleton__item--3 {
  width: 56px;
}

.nav-skeleton__item--4 {
  width: 80px;
}

@keyframes nav-skeleton-wave {
  0% {
    background-position: 100% 0;
  }

  100% {
    background-position: 0 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .nav-skeleton__item {
    animation: none;
  }
}

.nav-empty {
  color: rgba(0, 0, 0, 0.45);
  font-size: 14px;
}

.user-dropdown {
  flex-shrink: 0;
}

.user-trigger {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  height: 40px;
  padding: 0 10px;
  border: 0;
  border-radius: 20px;
  background: transparent;
  font-size: 14px;
  cursor: pointer;
  transition:
    background-color 250ms ease-in-out,
    color 250ms ease-in-out;
}

.user-trigger:hover {
  background: rgba(36, 187, 255, 0.08);
}

.user-trigger:focus-visible {
  outline: 2px solid #24bbff;
  outline-offset: 2px;
}

.user-avatar {
  flex-shrink: 0;
  background: #24bbff;
  color: #ffffff;
  font-size: 15px;
}

.user-name {
  color: rgba(0, 0, 0, 0.88);
  font-weight: 500;
  white-space: nowrap;
}

.user-arrow {
  color: rgba(0, 0, 0, 0.45);
  font-size: 10px;
  transition: transform 250ms ease-in-out;
}

.user-dropdown-open .user-arrow {
  transform: rotate(180deg);
}

.user-panel {
  min-width: 200px;
  padding: 6px;
  background: #ffffff;
  border-radius: 10px;
  box-shadow:
    0 6px 16px rgba(0, 0, 0, 0.12),
    0 3px 6px rgba(0, 0, 0, 0.08);
}

.user-panel__info {
  padding: 10px 12px;
}

.user-panel__name {
  margin: 0;
  color: rgba(0, 0, 0, 0.88);
  font-size: 15px;
  font-weight: 600;
}

.user-panel__account {
  margin: 4px 0 0;
  color: rgba(0, 0, 0, 0.45);
  font-size: 13px;
}

.user-panel__divider {
  height: 1px;
  margin: 4px 0;
  background: #f0f0f0;
}

.user-panel__logout {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 9px 12px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: rgba(0, 0, 0, 0.88);
  font-size: 14px;
  text-align: left;
  cursor: pointer;
  transition:
    background-color 250ms ease-in-out,
    color 250ms ease-in-out;
}

.user-panel__logout:hover:not(:disabled) {
  background: rgba(36, 187, 255, 0.1);
  color: #24bbff;
}

.user-panel__logout:disabled {
  color: rgba(0, 0, 0, 0.35);
  cursor: not-allowed;
}

.user-panel__logout:focus-visible {
  outline: 2px solid #24bbff;
  outline-offset: -2px;
}

.app-body {
  display: flex;
  flex: 1;
  min-height: 0;
}

.app-content {
  flex: 1;
  min-width: 0;
  padding: 24px;
}

@media (max-width: 768px) {
  .app-header {
    gap: 12px;
    padding: 0 12px;
  }

  .brand {
    font-size: 16px;
  }

  .user-name,
  .user-arrow {
    display: none;
  }

  .app-content {
    padding: 16px;
  }
}
</style>
