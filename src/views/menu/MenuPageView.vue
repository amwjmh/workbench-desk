<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { menuStore } from '@/stores/menu'

const route = useRoute()
const router = useRouter()
const ready = ref(menuStore.loaded)

const menu = computed(() => menuStore.findByPath(route.path))

/** 校验当前路径是否在当前用户可见菜单树中，无权限时回到工作台 */
async function ensureAccess(path: string) {
  try {
    await menuStore.loadMenus()
  } catch {
    // 错误提示已由请求拦截器统一处理
  }
  ready.value = true
  const matched = menuStore.findByPath(path)
  if (!matched) {
    await router.replace('/')
    return
  }
  document.title = `${matched.permissionName} - Workbench Desk`
}

onMounted(() => {
  void ensureAccess(route.path)
})

watch(
  () => route.path,
  (path) => {
    ready.value = menuStore.loaded
    void ensureAccess(path)
  },
)
</script>

<template>
  <div class="menu-page">
    <a-card v-if="ready && menu" :title="menu.permissionName" :bordered="false" class="menu-card">
      <a-descriptions title="菜单权限信息" bordered :column="1" size="middle">
        <a-descriptions-item label="菜单名称">{{ menu.permissionName }}</a-descriptions-item>
        <a-descriptions-item label="权限编码">{{ menu.permissionCode }}</a-descriptions-item>
        <a-descriptions-item label="菜单路径">{{ menu.menuUrl || '-' }}</a-descriptions-item>
      </a-descriptions>
    </a-card>
    <div v-else class="menu-loading">
      <a-spin />
    </div>
  </div>
</template>

<style scoped>
.menu-card {
  max-width: 760px;
  margin: 0 auto;
  border-radius: 12px;
}

.menu-loading {
  display: flex;
  justify-content: center;
  padding: 80px 0;
}
</style>
