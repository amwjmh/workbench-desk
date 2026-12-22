<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { message } from 'ant-design-vue'
import type { FormInstance, TableColumnType } from 'ant-design-vue'
import {
  assignUserPermissions,
  createPermission,
  deletePermission,
  getPermissionTree,
  getUserDirectPermissions,
  updatePermission,
} from '@/api/permission'
import { getUsers } from '@/api/user'
import type { CreatePermissionPayload, PermissionHttpMethod, PermissionTreeNode, PermissionType } from '@/types/permission'
import { PERMISSION_TYPE_META } from '@/types/permission'
import type { Rule } from 'ant-design-vue/es/form'

// ---------- 权限树 ----------
const tree = ref<PermissionTreeNode[]>([])
const treeLoading = ref(false)
const keyword = ref('')

const methodOptions: { label: PermissionHttpMethod; value: PermissionHttpMethod }[] = (
  ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'ALL'] as PermissionHttpMethod[]
).map((m) => ({ label: m, value: m }))

/** 表格数据节点：叶子节点不携带 children */
type TableTreeNode = Omit<PermissionTreeNode, 'children'> & { children?: TableTreeNode[] }

/** 关键字过滤：命中节点的祖先链保留，空 children 剔除（避免表格显示空展开箭头） */
function filterTree(nodes: PermissionTreeNode[], key: string): TableTreeNode[] {
  const result: TableTreeNode[] = []
  for (const node of nodes) {
    const children = filterTree(node.children ?? [], key)
    const selfMatched =
      !key ||
      node.permissionName?.toLowerCase().includes(key) ||
      node.permissionCode?.toLowerCase().includes(key)
    if (selfMatched || children.length) {
      const { id, parentId, permissionName, permissionCode, permissionType, menuUrl, apiUrl, method, icon, sort, status } = node
      result.push({
        id, parentId, permissionName, permissionCode, permissionType, menuUrl, apiUrl, method, icon, sort, status,
        // 无下级时不携带 children 字段，避免 a-table 渲染空展开图标
        ...(children.length ? { children } : {}),
      })
    }
  }
  return result
}

const filteredTree = computed(() =>
  filterTree(tree.value, keyword.value.trim().toLowerCase()),
)

const columns: TableColumnType[] = [
  { title: '权限名称', dataIndex: 'permissionName', key: 'permissionName' },
  { title: '权限编码', dataIndex: 'permissionCode', key: 'permissionCode' },
  { title: '类型', dataIndex: 'permissionType', key: 'permissionType', width: 90 },
  { title: '路径 / 方法', key: 'target' },
  { title: '排序', dataIndex: 'sort', key: 'sort', width: 80 },
  { title: '状态', dataIndex: 'status', key: 'status', width: 100 },
  { title: '操作', key: 'action', width: 150 },
]

async function loadTree() {
  treeLoading.value = true
  try {
    tree.value = await getPermissionTree()
  } catch {
    // 错误提示已由请求拦截器统一处理
  } finally {
    treeLoading.value = false
  }
}

// ---------- 状态切换 ----------
const statusSavingId = ref('')

async function handleStatusChange(record: PermissionTreeNode, next: number) {
  if (record.status === next) return
  statusSavingId.value = record.id
  try {
    await updatePermission(record.id, { status: next })
    record.status = next
    message.success(next === 1 ? '权限已启用' : '权限已禁用')
  } catch {
    // 错误提示已由请求拦截器统一处理
  } finally {
    statusSavingId.value = ''
  }
}

// ---------- 新增 / 编辑 ----------
type ModalMode = 'create' | 'edit'
const modalOpen = ref(false)
const modalMode = ref<ModalMode>('create')
const submitting = ref(false)
const editingId = ref('')
const formRef = ref<FormInstance>()

const formState = reactive({
  permissionName: '',
  permissionCode: '',
  permissionType: 2,
  parentId: '0',
  menuUrl: '',
  apiUrl: '',
  method: 'GET' as PermissionHttpMethod,
  icon: '',
  sort: 0,
  status: 1,
})

const formRules = computed<Record<string, Rule[]>>(() => {
  const rules: Record<string, Rule[]> = {
    permissionName: [
      { required: true, message: '请输入权限名称' },
      { max: 50, message: '权限名称最长 50 个字符' },
    ],
    permissionCode: [
      { required: true, message: '请输入权限编码' },
      { pattern: /^[a-z][a-z0-9:_-]*$/, message: '小写字母开头，仅含小写字母、数字、冒号、下划线、中划线' },
      { max: 100, message: '权限编码最长 100 个字符' },
    ],
    permissionType: [{ required: true, message: '请选择权限类型' }],
  }
  if (formState.permissionType === 1) {
    rules.menuUrl = [
      { required: true, message: '菜单权限需填写菜单路径' },
      { max: 200, message: '菜单路径最长 200 个字符' },
    ]
  }
  if (formState.permissionType === 3) {
    rules.apiUrl = [
      { required: true, message: '接口权限需填写接口 URL 模式' },
      { max: 500, message: '接口 URL 最长 500 个字符' },
    ]
    rules.method = [{ required: true, message: '接口权限需选择 HTTP 方法' }]
  }
  return rules
})

/** 父权限下拉树数据（编辑时排除自身子树，防止环） */
const parentTreeData = computed(() => {
  interface ParentOptionData {
    title: string
    value: string
    children?: ParentOptionData[]
  }
  const skipId = modalMode.value === 'edit' ? editingId.value : null
  const mapNodes = (nodes: PermissionTreeNode[]): ParentOptionData[] =>
    nodes
      .filter((node) => node.id !== skipId)
      .map((node) => {
        const children = mapNodes(node.children ?? [])
        return {
          title: `${node.permissionName}（${node.permissionCode}）`,
          value: node.id,
          ...(children.length ? { children } : {}),
        }
      })
  return [{ title: '根节点', value: '0', children: mapNodes(tree.value) }]
})

const modalTitle = computed(() =>
  modalMode.value === 'create' ? '新增权限' : '编辑权限',
)

function resetForm() {
  formState.permissionName = ''
  formState.permissionCode = ''
  formState.permissionType = 2
  formState.parentId = '0'
  formState.menuUrl = ''
  formState.apiUrl = ''
  formState.method = 'GET'
  formState.icon = ''
  formState.sort = 0
  formState.status = 1
}

function openCreate() {
  modalMode.value = 'create'
  editingId.value = ''
  resetForm()
  modalOpen.value = true
  formRef.value?.clearValidate()
}

function openEdit(record: PermissionTreeNode) {
  modalMode.value = 'edit'
  editingId.value = record.id
  formState.permissionName = record.permissionName ?? ''
  formState.permissionCode = record.permissionCode ?? ''
  formState.permissionType = record.permissionType
  formState.parentId = record.parentId ?? '0'
  formState.menuUrl = record.menuUrl ?? ''
  formState.apiUrl = record.apiUrl ?? ''
  formState.method = record.method ?? 'GET'
  formState.icon = record.icon ?? ''
  formState.sort = record.sort ?? 0
  formState.status = record.status
  modalOpen.value = true
  formRef.value?.clearValidate()
}

function buildPayload(): CreatePermissionPayload {
  const payload: CreatePermissionPayload = {
    permissionName: formState.permissionName,
    permissionCode: formState.permissionCode,
    permissionType: formState.permissionType as PermissionType,
    parentId: formState.parentId,
    sort: formState.sort,
    status: formState.status,
  }
  if (formState.permissionType === 1) {
    payload.menuUrl = formState.menuUrl
    if (formState.icon) payload.icon = formState.icon
  }
  if (formState.permissionType === 3) {
    payload.apiUrl = formState.apiUrl
    payload.method = formState.method
  }
  return payload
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
      await createPermission(buildPayload())
      message.success('权限创建成功')
    } else {
      await updatePermission(editingId.value, buildPayload())
      message.success('权限更新成功')
    }
    modalOpen.value = false
    await loadTree()
  } catch {
    // 错误提示已由请求拦截器统一处理
  } finally {
    submitting.value = false
  }
}

// ---------- 删除（软删除，被持有时后端拒绝） ----------
const deletingId = ref('')

async function handleDelete(record: PermissionTreeNode) {
  deletingId.value = record.id
  try {
    await deletePermission(record.id)
    message.success('权限已删除')
    await loadTree()
  } catch {
    // 错误提示已由请求拦截器统一处理（被持有会提示先解除授权）
  } finally {
    deletingId.value = ''
  }
}

// ---------- 用户直接授权 ----------
const assignOpen = ref(false)
const assignLoading = ref(false)
const assignSaving = ref(false)
const assignTargetId = ref<string>()
const targetOptions = ref<{ label: string; value: string }[]>([])
const checkedKeys = ref<string[]>([])

const assignTreeData = computed(() => {
  interface AssignTreeNodeData {
    title: string
    key: string
    children?: AssignTreeNodeData[]
  }
  const mapNodes = (nodes: PermissionTreeNode[]): AssignTreeNodeData[] =>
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
  return mapNodes(tree.value)
})

function openAssign() {
  assignTargetId.value = undefined
  checkedKeys.value = []
  targetOptions.value = []
  assignOpen.value = true
  assignLoading.value = true
  getUsers()
    .then((list) => {
      targetOptions.value = list.map((user) => ({
        label: `${user.username}（${user.email}）`,
        value: user.id,
      }))
    })
    .catch(() => {
      // 错误提示已由请求拦截器统一处理
    })
    .finally(() => {
      assignLoading.value = false
    })
}

/** 选择目标后回显其当前持有的权限 */
function handleAssignTargetChange(targetId: unknown) {
  if (typeof targetId !== 'string') return
  checkedKeys.value = []
  assignLoading.value = true
  getUserDirectPermissions(targetId)
    .then((owned) => {
      checkedKeys.value = owned.map((item) => item.id)
    })
    .catch(() => {
      // 错误提示已由请求拦截器统一处理
    })
    .finally(() => {
      assignLoading.value = false
    })
}

/** 全量覆盖式提交 */
async function handleAssignSubmit() {
  if (!assignTargetId.value) {
    message.warning('请先选择目标')
    return
  }
  assignSaving.value = true
  try {
    await assignUserPermissions(assignTargetId.value, {
      permissionIds: checkedKeys.value,
    })
    message.success('用户授权成功')
    assignOpen.value = false
  } catch {
    // 错误提示已由请求拦截器统一处理
  } finally {
    assignSaving.value = false
  }
}

onMounted(() => {
  void loadTree()
})
</script>

<template>
  <div class="permission-management">
    <a-card :bordered="false" class="permission-management__card" title="权限管理">
      <template #extra>
        <div class="permission-management__toolbar">
          <a-input-search
            v-model:value="keyword"
            allow-clear
            class="permission-management__search"
            placeholder="搜索权限名称 / 编码"
            @search="() => {}"
          />
          <a-button type="primary" @click="openCreate">新增权限</a-button>
        </div>
      </template>

      <a-table
        :columns="columns"
        :data-source="filteredTree"
        :loading="treeLoading"
        :pagination="false"
        :row-key="(record: PermissionTreeNode) => record.id"
        :scroll="{ x: 860 }"
        size="middle"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'permissionType'">
            <a-tag :color="PERMISSION_TYPE_META[(record as PermissionTreeNode).permissionType]?.color">
              {{ PERMISSION_TYPE_META[(record as PermissionTreeNode).permissionType]?.label ?? (record as PermissionTreeNode).permissionType }}
            </a-tag>
          </template>
          <template v-else-if="column.key === 'target'">
            <span v-if="(record as PermissionTreeNode).permissionType === 1">
              {{ (record as PermissionTreeNode).menuUrl || '-' }}
            </span>
            <span v-else-if="(record as PermissionTreeNode).permissionType === 3">
              {{ (record as PermissionTreeNode).method }}
              {{ (record as PermissionTreeNode).apiUrl || '-' }}
            </span>
            <span v-else>-</span>
          </template>
          <template v-else-if="column.key === 'status'">
            <a-switch
              :checked="(record as PermissionTreeNode).status === 1"
              :loading="statusSavingId === (record as PermissionTreeNode).id"
              checked-children="启用"
              un-checked-children="禁用"
              @change="(checked: boolean | string | number) => handleStatusChange(record as PermissionTreeNode, checked ? 1 : 0)"
            />
          </template>
          <template v-else-if="column.key === 'action'">
            <a-space>
              <a-button size="small" type="link" @click="openEdit(record as PermissionTreeNode)">编辑</a-button>
              <a-popconfirm
                placement="left"
                title="仍被角色或用户持有的权限无法删除，确定删除吗？"
                @confirm="handleDelete(record as PermissionTreeNode)"
              >
                <a-button
                  :loading="deletingId === (record as PermissionTreeNode).id"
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

      <div class="permission-management__assign-entry">
        <a-button @click="openAssign">用户直接授权</a-button>
      </div>
    </a-card>

    <!-- 新增 / 编辑权限 -->
    <a-modal
      v-model:open="modalOpen"
      :confirm-loading="submitting"
      :title="modalTitle"
      :width="520"
      destroy-on-close
      @ok="handleSubmit"
    >
      <a-form
        ref="formRef"
        :label-col="{ span: 6 }"
        :model="formState"
        :rules="formRules"
        class="permission-management__form"
      >
        <a-form-item label="权限类型" name="permissionType">
          <a-radio-group v-model:value="formState.permissionType" :disabled="modalMode === 'edit'">
            <a-radio :value="1">菜单</a-radio>
            <a-radio :value="2">按钮</a-radio>
            <a-radio :value="3">接口</a-radio>
          </a-radio-group>
        </a-form-item>
        <a-form-item label="权限名称" name="permissionName">
          <a-input v-model:value="formState.permissionName" :maxlength="50" placeholder="如：创建文档" />
        </a-form-item>
        <a-form-item label="权限编码" name="permissionCode">
          <a-input
            v-model:value="formState.permissionCode"
            :maxlength="100"
            placeholder="全局唯一，小写冒号分层，如 document:create"
          />
        </a-form-item>
        <a-form-item label="父权限" name="parentId">
          <a-tree-select
            v-model:value="formState.parentId"
            :tree-data="parentTreeData"
            :tree-default-expand-all="true"
            allow-clear
            placeholder="选择父权限，默认根节点"
          />
        </a-form-item>
        <a-form-item v-if="formState.permissionType === 1" label="菜单路径" name="menuUrl">
          <a-input v-model:value="formState.menuUrl" :maxlength="200" placeholder="如 /documents" />
        </a-form-item>
        <a-form-item v-if="formState.permissionType === 1" label="图标" name="icon">
          <a-input v-model:value="formState.icon" placeholder="@ant-design/icons-vue 组件名，如 FileTextOutlined" />
        </a-form-item>
        <template v-if="formState.permissionType === 3">
          <a-form-item label="接口 URL" name="apiUrl">
            <a-input
              v-model:value="formState.apiUrl"
              :maxlength="500"
              placeholder="** 前缀匹配，:id 单段占位，如 /api/documents/**"
            />
          </a-form-item>
          <a-form-item label="HTTP 方法" name="method">
            <a-select v-model:value="formState.method" :options="methodOptions" />
          </a-form-item>
        </template>
        <a-form-item label="排序" name="sort">
          <a-input-number v-model:value="formState.sort" :min="0" class="permission-management__sort" />
        </a-form-item>
        <a-form-item label="状态" name="status">
          <a-switch
            :checked="formState.status === 1"
            checked-children="启用"
            un-checked-children="禁用"
            @change="(checked: boolean | string | number) => (formState.status = checked ? 1 : 0)"
          />
        </a-form-item>
      </a-form>
    </a-modal>

    <!-- 用户直接授权 -->
    <a-modal
      v-model:open="assignOpen"
      :confirm-loading="assignSaving"
      :width="560"
      destroy-on-close
      ok-text="保存分配"
      title="用户直接授权"
      @ok="handleAssignSubmit"
    >
      <a-spin :spinning="assignLoading">
        <a-select
          v-model:value="assignTargetId"
          :options="targetOptions"
          class="permission-management__target-select"
          placeholder="选择用户"
          show-search
          option-filter-prop="label"
          @change="handleAssignTargetChange"
        />
        <template v-if="assignTargetId">
          <a-tree
            v-model:checked-keys="checkedKeys"
            :tree-data="assignTreeData"
            block-node
            checkable
            default-expand-all
          />
          <p class="permission-management__assign-tip">保存后将全量覆盖该用户的直接授权</p>
        </template>
        <a-empty v-else description="请先选择目标" />
      </a-spin>
    </a-modal>
  </div>
</template>

<style scoped>
.permission-management__card {
  border-radius: 12px;
}

.permission-management__toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
}

.permission-management__search {
  width: 220px;
}

.permission-management__form {
  padding-top: 12px;
}

.permission-management__sort {
  width: 120px;
}

.permission-management__assign-entry {
  display: flex;
  gap: 12px;
  margin-top: 16px;
}

.permission-management__target-select {
  width: 100%;
  margin-bottom: 16px;
}

.permission-management__assign-tip {
  margin-top: 12px;
  color: rgba(0, 0, 0, 0.45);
  font-size: 12px;
}
</style>
