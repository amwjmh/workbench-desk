<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { message } from 'ant-design-vue'
import type { FormInstance, TableColumnType } from 'ant-design-vue'
import { createUser, deleteUser, getUsers, updateUser } from '@/api/user'
import { assignUserRoles, getRoles, getUserRoles, removeUserRole } from '@/api/role'
import type { UserRecord } from '@/types/user'
import type { RoleRecord } from '@/types/role'

const records = ref<UserRecord[]>([])
const loading = ref(false)
const keyword = ref('')

/** 前端关键字过滤：匹配用户名 / 显示名 / 邮箱 */
const filteredRecords = computed(() => {
  const key = keyword.value.trim().toLowerCase()
  if (!key) return records.value
  return records.value.filter(
    (item) =>
      item.username?.toLowerCase().includes(key) ||
      item.realName?.toLowerCase().includes(key) ||
      item.email?.toLowerCase().includes(key),
  )
})

const columns: TableColumnType[] = [
  { title: '用户名', dataIndex: 'username', key: 'username' },
  { title: '邮箱', dataIndex: 'email', key: 'email' },
  { title: '显示名', dataIndex: 'realName', key: 'realName' },
  { title: '状态', dataIndex: 'status', key: 'status', width: 90 },
  { title: '创建时间', dataIndex: 'createdAt', key: 'createdAt', width: 180 },
  { title: '操作', key: 'action', width: 200 },
]

function formatTime(value: string | null): string {
  if (!value) return '-'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('zh-CN', { hour12: false })
}

async function loadRecords() {
  loading.value = true
  try {
    records.value = await getUsers()
  } catch {
    // 错误提示已由请求拦截器统一处理
  } finally {
    loading.value = false
  }
}

// ---------- 新增 / 编辑弹窗 ----------
type ModalMode = 'create' | 'edit'
const modalOpen = ref(false)
const modalMode = ref<ModalMode>('create')
const submitting = ref(false)
const editingId = ref('')
const formRef = ref<FormInstance>()

const formState = reactive({
  name: '',
  email: '',
  password: '',
})

const formRules = computed(() => {
  const base = {
    name: [
      { required: true, message: '请输入用户名' },
      { max: 50, message: '用户名最长 50 个字符' },
    ],
    email: [
      { required: true, message: '请输入邮箱' },
      { type: 'email' as const, message: '邮箱格式不正确' },
      { max: 100, message: '邮箱最长 100 个字符' },
    ],
  }
  // 新增时密码必填；编辑时留空表示不修改密码
  const password = modalMode.value === 'create'
    ? [
        { required: true, message: '请输入密码' },
        { min: 6, message: '密码最少 6 个字符' },
        { max: 255, message: '密码最长 255 个字符' },
      ]
    : [
        { min: 6, message: '密码最少 6 个字符' },
        { max: 255, message: '密码最长 255 个字符' },
      ]
  return { ...base, password }
})

const modalTitle = computed(() => (modalMode.value === 'create' ? '新增用户' : '编辑用户'))

function openCreate() {
  modalMode.value = 'create'
  editingId.value = ''
  formState.name = ''
  formState.email = ''
  formState.password = ''
  modalOpen.value = true
  formRef.value?.clearValidate()
}

function openEdit(record: UserRecord) {
  modalMode.value = 'edit'
  editingId.value = record.id
  formState.name = record.username ?? ''
  formState.email = record.email ?? ''
  formState.password = ''
  modalOpen.value = true
  formRef.value?.clearValidate()
}

async function handleSubmit() {
  try {
    await formRef.value?.validate()
  } catch {
    return
  }
  submitting.value = true
  try {
    if (modalMode.value === 'create') {
      await createUser({
        name: formState.name,
        email: formState.email,
        password: formState.password,
      })
      message.success('用户创建成功')
    } else {
      const payload: { name?: string; email?: string; password?: string } = {
        name: formState.name,
        email: formState.email,
      }
      if (formState.password) payload.password = formState.password
      await updateUser(editingId.value, payload)
      message.success('用户更新成功')
    }
    modalOpen.value = false
    await loadRecords()
  } catch {
    // 错误提示已由请求拦截器统一处理
  } finally {
    submitting.value = false
  }
}

// ---------- 删除 ----------
const deletingId = ref('')

async function handleDelete(record: UserRecord) {
  deletingId.value = record.id
  try {
    await deleteUser(record.id)
    message.success('用户已删除')
    await loadRecords()
  } catch {
    // 错误提示已由请求拦截器统一处理
  } finally {
    deletingId.value = ''
  }
}

onMounted(() => {
  void loadRecords()
})

// ---------- 分配角色弹窗 ----------
const roleAssignOpen = ref(false)
const roleAssignLoading = ref(false)
const roleAssignSaving = ref(false)
const roleAssignUser = ref<UserRecord | null>(null)
/** 全部角色列表（弹窗首次打开时加载缓存） */
const allRoles = ref<RoleRecord[]>([])
const selectedRoleIds = ref<string[]>([])
/** 当前用户已分配的角色，供单个移除 */
const assignedRoles = ref<RoleRecord[]>([])

async function openRoleAssign(record: UserRecord) {
  roleAssignUser.value = record
  selectedRoleIds.value = []
  assignedRoles.value = []
  roleAssignOpen.value = true
  roleAssignLoading.value = true
  try {
    if (!allRoles.value.length) {
      allRoles.value = await getRoles()
    }
    // 回显该用户当前持有的角色
    const owned = await getUserRoles(record.id)
    assignedRoles.value = owned
    selectedRoleIds.value = owned.map((role) => role.id)
  } catch {
    // 错误提示已由请求拦截器统一处理
  } finally {
    roleAssignLoading.value = false
  }
}

/** 移除用户的单个角色关联：DELETE /role/user/:userId/:roleId */
async function handleRemoveAssignedRole(roleId: string) {
  if (!roleAssignUser.value) return
  roleAssignLoading.value = true
  try {
    await removeUserRole(roleAssignUser.value.id, roleId)
    assignedRoles.value = assignedRoles.value.filter((role) => role.id !== roleId)
    selectedRoleIds.value = selectedRoleIds.value.filter((id) => id !== roleId)
    message.success('已移除该角色')
  } catch {
    // 错误提示已由请求拦截器统一处理
  } finally {
    roleAssignLoading.value = false
  }
}

/** 全量覆盖用户角色列表：POST /role/user/:userId */
async function handleRoleAssignSubmit() {
  if (!roleAssignUser.value) return
  roleAssignSaving.value = true
  try {
    const owned = await assignUserRoles(roleAssignUser.value.id, {
      roleIds: selectedRoleIds.value,
    })
    assignedRoles.value = owned
    selectedRoleIds.value = owned.map((role) => role.id)
    message.success('角色分配成功')
  } catch {
    // 错误提示已由请求拦截器统一处理
  } finally {
    roleAssignSaving.value = false
  }
}
</script>

<template>
  <div class="user-management">
    <a-card :bordered="false" class="user-management__card" title="用户管理">
      <template #extra>
        <div class="user-management__toolbar">
          <a-input-search
            v-model:value="keyword"
            allow-clear
            class="user-management__search"
            placeholder="搜索用户名 / 显示名 / 邮箱"
            @search="() => {}"
          />
          <a-button type="primary" @click="openCreate">新增用户</a-button>
        </div>
      </template>

      <a-table
        :columns="columns"
        :data-source="filteredRecords"
        :loading="loading"
        :pagination="{ showTotal: (total: number) => `共 ${total} 条` }"
        :row-key="(record: UserRecord) => record.id"
        :scroll="{ x: 720 }"
        size="middle"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'realName'">
            {{ (record as UserRecord).realName || '-' }}
          </template>
          <template v-else-if="column.key === 'status'">
            <a-tag :color="(record as UserRecord).status === 1 ? 'success' : 'default'">
              {{ (record as UserRecord).status === 1 ? '正常' : '停用' }}
            </a-tag>
          </template>
          <template v-else-if="column.key === 'createdAt'">
            {{ formatTime((record as UserRecord).createdAt) }}
          </template>
          <template v-else-if="column.key === 'action'">
            <a-space>
              <a-button size="small" type="link" @click="openRoleAssign(record as UserRecord)">分配角色</a-button>
              <a-button size="small" type="link" @click="openEdit(record as UserRecord)">编辑</a-button>
              <a-popconfirm
                placement="left"
                title="确定删除该用户吗？"
                @confirm="handleDelete(record as UserRecord)"
              >
                <a-button
                  :loading="deletingId === (record as UserRecord).id"
                  danger
                  size="small"
                  type="link"
                >
                  删除
                </a-button>
              </a-popconfirm>
            </a-space>
          </template>
        </template>
      </a-table>
    </a-card>

    <a-modal
      v-model:open="modalOpen"
      :confirm-loading="submitting"
      :title="modalTitle"
      :width="440"
      destroy-on-close
      @ok="handleSubmit"
    >
      <a-form
        ref="formRef"
        :label-col="{ span: 5 }"
        :model="formState"
        :rules="formRules"
        class="user-management__form"
      >
        <a-form-item label="用户名" name="name">
          <a-input
            v-model:value="formState.name"
            :maxlength="50"
            placeholder="全局唯一，作为登录用户名"
          />
        </a-form-item>
        <a-form-item label="邮箱" name="email">
          <a-input v-model:value="formState.email" :maxlength="100" placeholder="业务层唯一校验" />
        </a-form-item>
        <a-form-item label="密码" name="password">
          <a-input-password
            v-model:value="formState.password"
            :maxlength="255"
            :placeholder="modalMode === 'create' ? '6-255 个字符' : '留空则不修改密码'"
            autocomplete="new-password"
          />
        </a-form-item>
      </a-form>
    </a-modal>
    <!-- 分配角色 -->
    <a-modal
      v-model:open="roleAssignOpen"
      :confirm-loading="roleAssignSaving"
      :title="`分配角色 - ${roleAssignUser?.username ?? ''}`"
      :width="560"
      destroy-on-close
      ok-text="保存分配"
      @ok="handleRoleAssignSubmit"
    >
      <a-spin :spinning="roleAssignLoading">
        <div class="user-management__assigned">
          <span class="user-management__assigned-label">当前已分配：</span>
          <template v-if="assignedRoles.length">
            <a-tag
              v-for="role in assignedRoles"
              :key="role.id"
              closable
              @close.prevent="handleRemoveAssignedRole(role.id)"
            >
              {{ role.roleName }}
            </a-tag>
          </template>
          <span v-else class="user-management__assigned-empty">暂无角色</span>
        </div>

        <a-checkbox-group v-model:value="selectedRoleIds" class="user-management__role-options">
          <a-checkbox v-for="role in allRoles" :key="role.id" :value="role.id">
            {{ role.roleName }}
            <span class="user-management__role-code">{{ role.roleCode }}</span>
            <a-tag v-if="role.status !== 1" color="warning">已禁用</a-tag>
          </a-checkbox>
        </a-checkbox-group>
        <p class="user-management__assign-tip">保存后将全量覆盖该用户的角色列表</p>
      </a-spin>
    </a-modal>
  </div>
</template>

<style scoped>
.user-management__card {
  border-radius: 12px;
}

.user-management__toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
}

.user-management__search {
  width: 240px;
}

.user-management__form {
  padding-top: 12px;
}

.user-management__assigned {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin: 8px 0 16px;
}

.user-management__assigned-label,
.user-management__assigned-empty {
  color: rgba(0, 0, 0, 0.45);
}

.user-management__role-options {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.user-management__role-code {
  margin-left: 6px;
  color: rgba(0, 0, 0, 0.45);
  font-size: 12px;
}

.user-management__assign-tip {
  margin-top: 12px;
  color: rgba(0, 0, 0, 0.45);
  font-size: 12px;
}
</style>
