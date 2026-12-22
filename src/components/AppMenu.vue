<script lang="ts">
import type { Component } from 'vue'

export interface AppMenuItem {
  key: string
  label: string
  icon?: Component
  /** 菜单跳转路径 */
  url?: string
  children?: AppMenuItem[]
}
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { DownOutlined, MenuOutlined } from '@ant-design/icons-vue'

const props = withDefaults(
  defineProps<{
    items: AppMenuItem[]
    selectedKeys?: string[]
    /** 当前左侧子菜单面板对应的父菜单 key */
    activeKey?: string | null
  }>(),
  { selectedKeys: () => [], activeKey: null },
)

const emit = defineEmits<{
  select: [key: string]
  'parent-click': [item: AppMenuItem]
}>()

const rootRef = ref<HTMLElement | null>(null)
const mobileOpen = ref(false)

const selectedSet = computed(() => new Set(props.selectedKeys))

function hasSelected(item: AppMenuItem): boolean {
  if (selectedSet.value.has(item.key)) return true
  return item.children?.some(hasSelected) ?? false
}

function isActive(item: AppMenuItem) {
  return !!props.activeKey && props.activeKey === item.key
}

function handleLeafSelect(key: string) {
  emit('select', key)
  mobileOpen.value = false
}

/** 父菜单仅通知外部打开左侧子菜单面板，不在头部弹出子菜单 */
function handleParentClick(item: AppMenuItem) {
  emit('parent-click', item)
  mobileOpen.value = false
}

function handleDocumentPointerDown(event: PointerEvent) {
  if (!rootRef.value?.contains(event.target as Node)) {
    mobileOpen.value = false
  }
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') mobileOpen.value = false
}

onMounted(() => {
  document.addEventListener('pointerdown', handleDocumentPointerDown)
  document.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', handleDocumentPointerDown)
  document.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <nav ref="rootRef" class="app-menu" aria-label="主导航">
    <ul class="app-menu__list">
      <li
        v-for="item in items"
        :key="item.key"
        class="app-menu__item"
        :class="{
          'app-menu__item--submenu': !!item.children?.length,
          'is-selected': hasSelected(item),
          'is-active': isActive(item),
        }"
      >
        <button
          v-if="item.children?.length"
          type="button"
          class="app-menu__link"
          :aria-expanded="isActive(item)"
          aria-haspopup="true"
          @click="handleParentClick(item)"
        >
          <span class="app-menu__label">{{ item.label }}</span>
        </button>
        <button v-else type="button" class="app-menu__link" @click="handleLeafSelect(item.key)">
          <span class="app-menu__label">{{ item.label }}</span>
        </button>
      </li>
    </ul>

    <button
      type="button"
      class="app-menu__mobile-trigger"
      :aria-expanded="mobileOpen"
      aria-label="展开导航菜单"
      @click="mobileOpen = !mobileOpen"
    >
      <MenuOutlined />
    </button>

    <transition name="app-menu-mobile">
      <div v-if="mobileOpen" class="app-menu__mobile-panel">
        <ul class="app-menu__mobile-list">
          <li v-for="item in items" :key="item.key" class="app-menu__mobile-entry">
            <button
              v-if="item.children?.length"
              type="button"
              class="app-menu__mobile-link"
              :class="{
                'is-active': isActive(item),
                'is-selected': hasSelected(item),
              }"
              :aria-expanded="isActive(item)"
              aria-haspopup="true"
              @click="handleParentClick(item)"
            >
              <span class="app-menu__label">{{ item.label }}</span>
              <DownOutlined class="app-menu__arrow" />
            </button>
            <button
              v-else
              type="button"
              class="app-menu__mobile-link"
              :class="{ 'is-selected': hasSelected(item) }"
              @click="handleLeafSelect(item.key)"
            >
              <span class="app-menu__label">{{ item.label }}</span>
            </button>
          </li>
        </ul>
      </div>
    </transition>
  </nav>
</template>

<style scoped>
.app-menu {
  --app-menu-primary: #1084ff;
  --app-menu-bg: #ffffff;
  --app-menu-text: rgba(0, 0, 0, 0.88);
  --app-menu-duration: 250ms;
  --app-menu-easing: ease-in-out;

  position: relative;
  display: flex;
  align-items: center;
  min-width: 0;
  font-size: 14px;
}

.app-menu__list {
  display: flex;
  align-items: center;
  gap: 2px;
  height: 64px;
  margin: 0;
  padding: 0 8px;
  list-style: none;
  background: var(--app-menu-bg);
  border-radius: 8px;
}

.app-menu__item {
  position: relative;
  display: flex;
  flex-shrink: 0;
  align-items: center;
  height: 100%;
}

.app-menu__link {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 100%;
  padding: 0 14px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--app-menu-text);
  font-size: inherit;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: color var(--app-menu-duration) var(--app-menu-easing);
}

/* 底部边框线：由中心向两侧拉伸，贴齐头部容器底边 */
.app-menu__link::after {
  content: '';
  position: absolute;
  right: 12px;
  bottom: 0;
  left: 12px;
  height: 2px;
  border-radius: 2px 2px 0 0;
  background: var(--app-menu-primary);
  transform: scaleX(0);
  transform-origin: center;
  transition: transform var(--app-menu-duration) var(--app-menu-easing);
}

.app-menu__item:hover > .app-menu__link,
.app-menu__item:focus-within > .app-menu__link,
.app-menu__item.is-selected > .app-menu__link,
.app-menu__item.is-active > .app-menu__link {
  color: var(--app-menu-primary);
}

.app-menu__item:hover > .app-menu__link::after,
.app-menu__item:focus-within > .app-menu__link::after,
.app-menu__item.is-selected > .app-menu__link::after,
.app-menu__item.is-active > .app-menu__link::after {
  transform: scaleX(1);
}

.app-menu__link:focus-visible,
.app-menu__mobile-trigger:focus-visible,
.app-menu__mobile-link:focus-visible {
  outline: 2px solid var(--app-menu-primary);
  outline-offset: -2px;
}

.app-menu__mobile-trigger {
  display: none;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border: 0;
  border-radius: 8px;
  background: var(--app-menu-bg);
  color: var(--app-menu-text);
  font-size: 18px;
  cursor: pointer;
  transition: color var(--app-menu-duration) var(--app-menu-easing);
}

.app-menu__mobile-trigger:hover {
  color: var(--app-menu-primary);
}

.app-menu__mobile-panel {
  position: fixed;
  top: 72px;
  right: 12px;
  left: 12px;
  z-index: 1050;
  max-height: calc(100vh - 96px);
  overflow-y: auto;
  padding: 8px;
  background: var(--app-menu-bg);
  border-radius: 12px;
  border: 1px solid #f0f0f0;
}

.app-menu__mobile-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.app-menu__mobile-entry {
  display: flex;
  flex-direction: column;
}

.app-menu__mobile-link {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 12px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--app-menu-text);
  font-size: 15px;
  text-align: left;
  cursor: pointer;
  transition:
    color var(--app-menu-duration) var(--app-menu-easing),
    background-color var(--app-menu-duration) var(--app-menu-easing);
}

.app-menu__mobile-link::after {
  content: '';
  position: absolute;
  right: 12px;
  bottom: 2px;
  left: 12px;
  height: 2px;
  border-radius: 2px;
  background: var(--app-menu-primary);
  transform: scaleX(0);
  transform-origin: center;
  transition: transform var(--app-menu-duration) var(--app-menu-easing);
}

.app-menu__mobile-link:hover,
.app-menu__mobile-link.is-active,
.app-menu__mobile-link.is-selected {
  color: var(--app-menu-primary);
}

.app-menu__mobile-link:hover::after,
.app-menu__mobile-link.is-active::after,
.app-menu__mobile-link.is-selected::after {
  transform: scaleX(1);
}

.app-menu-mobile-enter-active,
.app-menu-mobile-leave-active {
  transition:
    opacity var(--app-menu-duration) var(--app-menu-easing),
    transform var(--app-menu-duration) var(--app-menu-easing);
}

.app-menu-mobile-enter-from,
.app-menu-mobile-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

@media (max-width: 900px) {
  .app-menu__list {
    display: none;
  }

  .app-menu__mobile-trigger {
    display: inline-flex;
  }
}

@media (min-width: 901px) {
  .app-menu__mobile-panel {
    display: none;
  }
}
</style>
