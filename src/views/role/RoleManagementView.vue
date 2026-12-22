<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { message } from 'ant-design-vue'
import type { FormInstance, TableColumnType } from 'ant-design-vue'
import {
  assignUserRoles,
  createRole,
  deleteRole,
  getRoles,
  getUserRoles,
  removeUserRole,
  updateRole,
} from '@/api/role'
import { getUsers } from '@/api/user'
import { assignRolePermissions, getPermissionTree, getRolePermissions } from '@/api/permission'
import type { RoleRecord } from '@/types/role'
import type { PermissionTreeNode } from '@/types/permission'
import { PERMISSION_TYPE_META } from '@/types/permission'
import type { UserRecord } from '@/types/user'

const roles = ref<RoleRecord[]>([])
const loading = ref(false)
const keyword = ref('')

/** 前端关键字过滤：匹配角色名称 / 编码 / 描述 */
const filteredRoles = computed(() => {
  const key = keyword.value.trim().toLowerCase()
  if (!key) return roles.value
  return roles.value.filter(
    (item) =>
      item.roleName?.toLowerCase().includes(key) ||
      item.roleCode?.toLowerCase().includes(key) ||
      item.description?.toLowerCase().includes(key),
  )
})

const columns: TableColumnType[] = [
  { title: '角色名称', dataIndex: 'roleName', key: 'roleName' },
  { title: '角色编码', dataIndex: 'roleCode', key: 'roleCode' },
  { title: '描述', dataIndex: 'description', key: 'description' },
  { title: '状态', dataIndex: 'status', key: 'status', width: 110 },
  { title: '操作', key: 'action', width: 280 },
]

async function loadRoles() {
  loading.value = true
  try {
    roles.value = await getRoles()
  } catch {
    // 错误提示已由请求拦截器统一处理
  } finally {
    loading.value = false
  }
}

// ---------- 状态切换（PATCH /role/:id） ----------
const statusSavingId = ref('')

async function handleStatusChange(record: RoleRecord, next: number) {
  if (record.status === next) return
  statusSavingId.value = record.id
  try {
    await updateRole(record.id, { status: next })
    record.status = next
    message.success(next === 1 ? '角色已启用' : '角色已禁用')
  } catch {
    // 错误提示已由请求拦截器统一处理
  } finally {
    statusSavingId.value = ''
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
  roleName: '',
  roleCode: '',
  description: '',
})

const formRules = {
  roleName: [
    { required: true, message: '请输入角色名称' },
    { max: 50, message: '角色名称最长 50 个字符' },
  ],
  roleCode: [
    { required: true, message: '请输入角色编码' },
    { pattern: /^[A-Z][A-Z0-9_]*$/, message: '仅支持大写字母、数字与下划线，且以字母开头' },
    { max: 50, message: '角色编码最长 50 个字符' },
  ],
  description: [{ max: 200, message: '描述最长 200 个字符' }],
}

const modalTitle = computed(() => (modalMode.value === 'create' ? '新增角色' : '编辑角色'))

function openCreate() {
  modalMode.value = 'create'
  editingId.value = ''
  formState.roleName = ''
  formState.roleCode = ''
  formState.description = ''
  modalOpen.value = true
  formRef.value?.clearValidate()
}

function openEdit(record: RoleRecord) {
  modalMode.value = 'edit'
  editingId.value = record.id
  formState.roleName = record.roleName ?? ''
  formState.roleCode = record.roleCode ?? ''
  formState.description = record.description ?? ''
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
      await createRole({
        roleName: formState.roleName,
        roleCode: formState.roleCode,
        description: formState.description || undefined,
      })
      message.success('角色创建成功')
    } else {
      await updateRole(editingId.value, {
        roleName: formState.roleName,
        roleCode: formState.roleCode,
        description: formState.description,
      })
      message.success('角色更新成功')
    }
    modalOpen.value = false
    await loadRoles()
  } catch {
    // 错误提示已由请求拦截器统一处理
  } finally {
    submitting.value = false
  }
}

// ---------- 删除（物理删除，同步清理用户-角色关联） ----------
const deletingId = ref('')

async function handleDelete(record: RoleRecord) {
  deletingId.value = record.id
  try {
    await deleteRole(record.id)
    message.success('角色已删除')
    await loadRoles()
  } catch {
    // 错误提示已由请求拦截器统一处理
  } finally {
    deletingId.value = ''
  }
}

// ---------- 用户角色分配弹窗 ----------
const assignOpen = ref(false)
const assignLoading = ref(false)
const assignSaving = ref(false)
const users = ref<UserRecord[]>([])
const assignUserId = ref<string>()
const selectedRoleIds = ref<string[]>([])
/** 当前用户已分配的角色，供单个移除 */
const assignedRoles = ref<RoleRecord[]>([])

const userOptions = computed(() =>
  users.value.map((user) => ({
    label: `${user.username}（${user.email}）`,
    value: user.id,
  })),
)

async function openAssign() {
  assignOpen.value = true
  assignUserId.value = undefined
  selectedRoleIds.value = []
  assignedRoles.value = []
  assignLoading.value = true
  try {
    const [roleList, userList] = await Promise.all([getRoles(), getUsers()])
    roles.value = roleList
    users.value = userList
  } catch {
    // 错误提示已由请求拦截器统一处理
  } finally {
    assignLoading.value = false
  }
}

async function handleAssignUserChange(userId: unknown) {
  if (typeof userId !== 'string') return
  selectedRoleIds.value = []
  assignedRoles.value = []
  assignLoading.value = true
  try {
    const list = await getUserRoles(userId)
    assignedRoles.value = list
    selectedRoleIds.value = list.map((role) => role.id)
  } catch {
    // 错误提示已由请求拦截器统一处理
  } finally {
    assignLoading.value = false
  }
}

/** 移除用户的单个角色关联：DELETE /role/user/:userId/:roleId */
async function handleRemoveAssigned(roleId: string) {
  if (!assignUserId.value) return
  assignLoading.value = true
  try {
    await removeUserRole(assignUserId.value, roleId)
    assignedRoles.value = assignedRoles.value.filter((role) => role.id !== roleId)
    selectedRoleIds.value = selectedRoleIds.value.filter((id) => id !== roleId)
    message.success('已移除该角色')
  } catch {
    // 错误提示已由请求拦截器统一处理
  } finally {
    assignLoading.value = false
  }
}

/** 全量覆盖用户角色列表：POST /role/user/:userId */
async function handleAssignSubmit() {
  if (!assignUserId.value) {
    message.warning('请先选择用户')
    return
  }
  assignSaving.value = true
  try {
    const list = await assignUserRoles(assignUserId.value, {
      roleIds: selectedRoleIds.value,
    })
    assignedRoles.value = list
    selectedRoleIds.value = list.map((role) => role.id)
    message.success('角色分配成功')
  } catch {
    // 错误提示已由请求拦截器统一处理
  } finally {
    assignSaving.value = false
  }
}

onMounted(() => {
  void loadRoles()
})

// ---------- 角色权限分配弹窗 ----------
const permOpen = ref(false)
const permLoading = ref(false)
const permSaving = ref(false)
const permRole = ref<RoleRecord | null>(null)
const permCheckedKeys = ref<string[]>([])
/** 权限树缓存，弹窗打开时首次加载 */
const permissionTree = ref<PermissionTreeNode[]>([])

const permTreeData = computed(() => {
  interface PermTreeNodeData {
    title: string
    key: string
    children?: PermTreeNodeData[]
  }
  const mapNodes = (nodes: PermissionTreeNode[]): PermTreeNodeData[] =>
    nodes.map((node) => {
      const children = mapNodes(node.children ?? [])
      const disabled = node.status !== 1 ? '（已禁用）' : ''
      const typeLabel = PERMISSION_TYPE_META[node.permissionType]?.label ?? node.permissionType
      return {
        title: `【${typeLabel}】${node.permissionName} ${node.permissionCode}${disabled}`,
        key: node.id,
        ...(children.length ? { children } : {}),
      }
    })
  return mapNodes(permissionTree.value)
})

async function openAssignPermission(record: RoleRecord) {
  permRole.value = record
  permCheckedKeys.value = []
  permOpen.value = true
  permLoading.value = true
  try {
    if (!permissionTree.value.length) {
      permissionTree.value = await getPermissionTree()
    }
    // 回显该角色当前持有的权限
    const owned = await getRolePermissions(record.id)
    permCheckedKeys.value = owned.map((item) => item.id)
  } catch {
    // 错误提示已由请求拦截器统一处理
  } finally {
    permLoading.value = false
  }
}

/** 全量覆盖式提交角色权限：POST /permission/role/:roleId */
async function handlePermSubmit() {
  if (!permRole.value) return
  permSaving.value = true
  try {
    await assignRolePermissions(permRole.value.id, {
      permissionIds: permCheckedKeys.value,
    })
    message.success('权限分配成功')
    permOpen.value = false
  } catch {
    // 错误提示已由请求拦截器统一处理
  } finally {
    permSaving.value = false
  }
}
</script>

<template>
  <div class="role-management">
    <a-card :bordered="false" class="role-management__card" title="角色管理">
      <template #extra>
        <div class="role-management__toolbar">
          <a-input-search
            v-model:value="keyword"
            allow-clear
            class="role-management__search"
            placeholder="搜索角色名称 / 编码 / 描述"
            @search="() => {}"
          />
          <a-button type="primary" @click="openCreate">新增角色</a-button>
        </div>
      </template>

      <a-table
        :columns="columns"
        :data-source="filteredRoles"
        :loading="loading"
        :pagination="{ showTotal: (total: number) => `共 ${total} 条` }"
        :row-key="(record: RoleRecord) => record.id"
        :scroll="{ x: 760 }"
        size="middle"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'description'">
            {{ (record as RoleRecord).description || '-' }}
          </template>
          <template v-else-if="column.key === 'status'">
            <a-switch
              :checked="(record as RoleRecord).status === 1"
              :loading="statusSavingId === (record as RoleRecord).id"
              checked-children="启用"
              un-checked-children="禁用"
              @change="(checked: boolean | string | number) => handleStatusChange(record as RoleRecord, checked ? 1 : 0)"
            />
          </template>
          <template v-else-if="column.key === 'action'">
            <a-space>
              <a-button size="small" type="link" @click="openAssignPermission(record as RoleRecord)">分配权限</a-button>
              <a-button size="small" type="link" @click="openAssign">分配用户</a-button>
              <a-button size="small" type="link" @click="openEdit(record as RoleRecord)">编辑</a-button>
              <a-popconfirm
                placement="left"
                title="删除角色将同步解除所有用户关联，确定删除吗？"
                @confirm="handleDelete(record as RoleRecord)"
              >
                <a-button
                  :loading="deletingId === (record as RoleRecord).id"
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

    <!-- 新增 / 编辑角色 -->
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
        class="role-management__form"
      >
        <a-form-item label="角色名称" name="roleName">
          <a-input v-model:value="formState.roleName" :maxlength="50" placeholder="展示用名称" />
        </a-form-item>
        <a-form-item label="角色编码" name="roleCode">
          <a-input
            v-model:value="formState.roleCode"
            :maxlength="50"
            placeholder="全局唯一，如 ROLE_OPERATOR"
          />
        </a-form-item>
        <a-form-item label="描述" name="description">
          <a-textarea
            v-model:value="formState.description"
            :maxlength="200"
            :rows="3"
            placeholder="角色职能描述（可选）"
          />
        </a-form-item>
      </a-form>
    </a-modal>

    <!-- 用户角色分配 -->
    <a-modal
      v-model:open="assignOpen"
      :confirm-loading="assignSaving"
      :width="560"
      destroy-on-close
      ok-text="保存分配"
      title="用户角色分配"
      @ok="handleAssignSubmit"
    >
      <div class="role-management__assign">
        <a-spin :spinning="assignLoading">
          <a-select
            v-model:value="assignUserId"
            :options="userOptions"
            class="role-management__user-select"
            placeholder="选择要分配角色的用户"
            show-search
            option-filter-prop="label"
            @change="handleAssignUserChange"
          />

          <template v-if="assignUserId">
            <div class="role-management__assigned">
              <span class="role-management__assigned-label">当前已分配：</span>
              <template v-if="assignedRoles.length">
                <a-tag
                  v-for="role in assignedRoles"
                  :key="role.id"
                  closable
                  @close.prevent="handleRemoveAssigned(role.id)"
                >
                  {{ role.roleName }}
                </a-tag>
              </template>
              <span v-else class="role-management__assigned-empty">暂无角色</span>
            </div>

            <a-checkbox-group v-model:value="selectedRoleIds" class="role-management__roles">
              <a-checkbox v-for="role in roles" :key="role.id" :value="role.id">
                {{ role.roleName }}
                <span class="role-management__role-code">{{ role.roleCode }}</span>
                <a-tag v-if="role.status !== 1" color="warning">已禁用</a-tag>
              </a-checkbox>
            </a-checkbox-group>
            <p class="role-management__assign-tip">保存后将全量覆盖该用户的角色列表</p>
          </template>
          <a-empty v-else description="请先选择用户" />
        </a-spin>
      </div>
    </a-modal>

    <!-- 角色权限分配 -->
    <a-modal
      v-model:open="permOpen"
      :confirm-loading="permSaving"
      :title="`权限分配 - ${permRole?.roleName ?? ''}`"
      :width="560"
      destroy-on-close
      ok-text="保存分配"
      @ok="handlePermSubmit"
    >
      <a-spin :spinning="permLoading">
        <a-tree
          v-model:checked-keys="permCheckedKeys"
          :tree-data="permTreeData"
          block-node
          checkable
          default-expand-all
        />
        <p class="role-management__assign-tip">保存后将全量覆盖该角色的权限列表</p>
      </a-spin>
    </a-modal>
  </div>
</template>

<style scoped>
.role-management__card {
  border-radius: 12px;
}

.role-management__toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
}

.role-management__search {
  width: 240px;
}

.role-management__form {
  padding-top: 12px;
}

.role-management__assign {
  padding-top: 8px;
}

.role-management__user-select {
  width: 100%;
}

.role-management__assigned {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 16px;
}

.role-management__assigned-label {
  color: rgba(0, 0, 0, 0.45);
}

.role-management__assigned-empty {
  color: rgba(0, 0, 0, 0.45);
}

.role-management__roles {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 16px;
}

.role-management__role-code {
  margin-left: 6px;
  color: rgba(0, 0, 0, 0.45);
  font-size: 12px;
}

.role-management__assign-tip {
  margin-top: 12px;
  color: rgba(0, 0, 0, 0.45);
  font-size: 12px;
}
</style>
