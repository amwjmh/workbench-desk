<script setup lang="ts">
import type { AppMenuItem } from './AppMenu.vue'

const props = defineProps<{
  items: AppMenuItem[]
  selectedKeys: string[]
}>()

const emit = defineEmits<{
  select: [key: string]
}>()

function isSelected(item: AppMenuItem) {
  return props.selectedKeys.includes(item.key)
}
</script>

<template>
  <ul class="app-menu__sublist">
    <li
      v-for="item in items"
      :key="item.key"
      class="app-menu__subentry"
      :class="{ 'app-menu__subgroup': !!item.children?.length }"
    >
      <template v-if="item.children?.length">
        <div class="app-menu__subgroup-title">
          <component :is="item.icon" v-if="item.icon" class="app-menu__icon" />
          <span>{{ item.label }}</span>
        </div>
        <AppMenuSubList
          :items="item.children"
          :selected-keys="selectedKeys"
          @select="emit('select', $event)"
        />
      </template>
      <button
        v-else
        type="button"
        class="app-menu__sublink"
        :class="{ 'is-selected': isSelected(item) }"
        @click="emit('select', item.key)"
      >
        <component :is="item.icon" v-if="item.icon" class="app-menu__icon" />
        <span>{{ item.label }}</span>
      </button>
    </li>
  </ul>
</template>

<style scoped>
.app-menu__sublist {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.app-menu__subentry {
  display: flex;
  flex-direction: column;
}

.app-menu__sublink {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 14px 20px 14px 20px;
  border: 0;
  border-left: 3px solid transparent;
  background: transparent;
  color: rgba(0, 0, 0, 0.88);
  font-size: 16px;
  line-height: 1.4;
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background-color 250ms ease-in-out,
    border-color 250ms ease-in-out,
    color 250ms ease-in-out;
}

.app-menu__sublink:hover {
  background: rgba(54, 66, 83, 0.08);
  color: #1084ff;
}

.app-menu__sublink.is-selected {
  background: rgba(16, 132, 255, 0.1);
  border-left-color: #1084ff;
  color: #1084ff;
}

.app-menu__sublink:focus-visible {
  outline: 2px solid #1084ff;
  outline-offset: -2px;
}

.app-menu__icon {
  font-size: 14px;
}

.app-menu__subgroup-title {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px 4px;
  color: rgba(0, 0, 0, 0.45);
  font-size: 12px;
  white-space: nowrap;
}

.app-menu__subgroup {
  padding-left: 10px;
}

.app-menu__subgroup .app-menu__sublist {
  padding-left: 10px;
}
</style>
