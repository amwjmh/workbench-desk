<script setup lang="ts">
import { computed, ref } from 'vue'
import { ReloadOutlined, UserOutlined } from '@ant-design/icons-vue'
import { getUserInfo } from '@/api/user'
import { authStore } from '@/stores/auth'

const loading = ref(false)

const user = computed(() => authStore.user)

function formatTime(value?: string | null) {
  if (!value) return '-'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('zh-CN')
}

async function fetchProfile() {
  const userId = authStore.userId
  if (!userId) return
  loading.value = true
  try {
    const info = await getUserInfo(userId)
    authStore.setUser(info)
  } catch {
    // 401 等认证错误已由响应拦截器统一处理
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="dashboard-page">
    <a-card title="工作台" :bordered="false" class="dashboard-card">
      <a-alert
        type="success"
        show-icon
        message="登录成功"
        description="你已通过身份认证，该页面受路由守卫保护，未登录用户会被重定向到登录页。"
      />

      <a-descriptions
        title="当前用户信息"
        bordered
        :column="1"
        size="middle"
        class="user-info"
      >
        <a-descriptions-item label="用户名">
          <UserOutlined class="user-icon" />
          {{ user?.username || '-' }}
        </a-descriptions-item>
        <a-descriptions-item label="显示名称">{{ user?.realName || '-' }}</a-descriptions-item>
        <a-descriptions-item label="邮箱">{{ user?.email || '-' }}</a-descriptions-item>
        <a-descriptions-item label="用户 ID">{{ user?.id || authStore.userId || '-' }}</a-descriptions-item>
        <a-descriptions-item label="最近登录">{{ formatTime(user?.lastLoginAt) }}</a-descriptions-item>
      </a-descriptions>

      <a-space class="actions">
        <a-button :loading="loading" @click="fetchProfile">
          <template #icon>
            <ReloadOutlined />
          </template>
          刷新用户信息
        </a-button>
      </a-space>
    </a-card>
  </div>
</template>

<style scoped>
.dashboard-card {
  max-width: 760px;
  margin: 0 auto;
  border-radius: 12px;
}

.user-info {
  margin-top: 24px;
}

.user-icon {
  margin-right: 6px;
  color: #1677ff;
}

.actions {
  margin-top: 24px;
}
</style>
