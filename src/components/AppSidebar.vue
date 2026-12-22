<script setup lang="ts">
import type { AppMenuItem } from './AppMenu.vue'
import AppMenuSubList from './AppMenuSubList.vue'

defineProps<{
  parent: AppMenuItem
  selectedKeys: string[]
}>()

const emit = defineEmits<{
  select: [key: string]
}>()
</script>

<template>
  <aside class="app-sidebar" aria-label="子菜单">
    <div class="app-sidebar__header">
      <span class="app-sidebar__title">
        <component :is="parent.icon" v-if="parent.icon" class="app-sidebar__icon" />
        <span>{{ parent.label }}</span>
      </span>
    </div>
    <div class="app-sidebar__body">
      <AppMenuSubList
        :items="parent.children ?? []"
        :selected-keys="selectedKeys"
        @select="emit('select', $event)"
      />
    </div>
  </aside>
</template>

<style scoped>
.app-sidebar {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  width: 240px;
  background: #ffffff;
  border-right: 1px solid #f0f0f0;
}

.app-sidebar__header {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  padding: 16px 16px 12px;
  border-bottom: 1px solid #f0f0f0;
}

.app-sidebar__title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  overflow: hidden;
  color: rgba(0, 0, 0, 0.88);
  font-size: 15px;
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.app-sidebar__icon {
  color: #1084ff;
  font-size: 16px;
}

.app-sidebar__body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 8px 0;
}

@media (max-width: 768px) {
  .app-sidebar {
    width: 200px;
  }
}
</style>
