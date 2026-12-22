<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { message } from 'ant-design-vue'
import type { FormInstance, TableColumnType, TablePaginationConfig } from 'ant-design-vue'
import {
  addTeamMember,
  createTeam,
  deleteTeam,
  getTeamMembers,
  getTeams,
  removeTeamMember,
  teamMemberRoleOptions,
  updateTeam,
  updateTeamMemberRole,
} from '@/api/team'
import { getUsers } from '@/api/user'
import type {
  TeamMemberItem,
  TeamMemberRole,
  TeamRecord,
} from '@/types/team'
import type { UserRecord } from '@/types/user'

// ---------- 团队列表（服务端分页） ----------
const teams = ref<TeamRecord[]>([])
const loading = ref(false)
const keyword = ref('')
const statusFilter = ref<number | undefined>(undefined)

const pagination = reactive({ current: 1, pageSize: 10, total: 0 })

const columns: TableColumnType[] = [
  { title: '团队名称', dataIndex: 'teamName', key: 'teamName' },
  { title: '团队编码', dataIndex: 'teamCode', key: 'teamCode' },
  { title: '负责人', dataIndex: 'leaderId', key: 'leaderId' },
  { title: '描述', dataIndex: 'description', key: 'description' },
  { title: '排序', dataIndex: 'sort', key: 'sort', width: 80 },
  { title: '状态', dataIndex: 'status', key: 'status', width: 100 },
  { title: '创建时间', dataIndex: 'createdAt', key: 'createdAt', width: 170 },
  { title: '操作', key: 'action', width: 160 },
]

function formatTime(value: string | null): string {
  if (!value) return '-'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('zh-CN', { hour12: false })
}

async function loadTeams() {
  loading.value = true
  try {
    const result = await getTeams({
      page: pagination.current,
      pageSize: pagination.pageSize,
      keyword: keyword.value.trim() || undefined,
      status: statusFilter.value,
    })
    teams.value = result.list
    pagination.total = result.total
  } catch {
    // 错误提示已由请求拦截器统一处理
  } finally {
    loading.value = false
  }
}

function handleSearch() {
  pagination.current = 1
  void loadTeams()
}

function handleTableChange(pag: TablePaginationConfig) {
  pagination.current = pag.current ?? 1
  pagination.pageSize = pag.pageSize ?? 10
  void loadTeams()
}

// ---------- 负责人名称映射 ----------
const users = ref<UserRecord[]>([])

async function loadUsers() {
  try {
    users.value = await getUsers()
  } catch {
    // 错误提示已由请求拦截器统一处理
  }
}

const leaderNameMap = computed(() => {
  const map = new Map<string, string>()
  for (const user of users.value) {
    map.set(user.id, user.realName || user.username)
  }
  return map
})

function leaderName(record: TeamRecord): string {
  if (!record.leaderId) return '-'
  return leaderNameMap.value.get(record.leaderId) ?? '未知用户'
}

// ---------- 状态切换 ----------
const statusSavingId = ref('')

async function handleStatusChange(record: TeamRecord, next: number) {
  if (record.status === next) return
  statusSavingId.value = record.id
  try {
    await updateTeam(record.id, { status: next })
    record.status = next
    message.success(next === 1 ? '团队已启用' : '团队已禁用')
  } catch {
    // 错误提示已由请求拦截器统一处理
  } finally {
    statusSavingId.value = ''
  }
}

// ---------- 新增 / 编辑团队 ----------
type ModalMode = 'create' | 'edit'
const modalOpen = ref(false)
const modalMode = ref<ModalMode>('create')
const submitting = ref(false)
const editingId = ref('')
const formRef = ref<FormInstance>()

const formState = reactive({
  teamName: '',
  teamCode: '',
  description: '',
  leaderId: undefined as string | undefined,
  parentId: '0',
  sort: 0,
  status: 1,
})

const formRules = {
  teamName: [
    { required: true, message: '请输入团队名称' },
    { max: 100, message: '团队名称最长 100 个字符' },
  ],
  teamCode: [{ max: 50, message: '团队编码最长 50 个字符' }],
  description: [{ max: 500, message: '描述最长 500 个字符' }],
}

const userOptions = computed(() =>
  users.value.map((user) => ({
    label: `${user.realName || user.username}（${user.username}）`,
    value: user.id,
  })),
)

/** 父团队选项：编辑时排除自身，防止环 */
const parentOptions = computed(() => {
  const options = [{ label: '根团队', value: '0' }]
  for (const team of teams.value) {
    if (modalMode.value === 'edit' && team.id === editingId.value) continue
    options.push({
      label: team.teamName,
      value: team.id,
    })
  }
  return options
})

const modalTitle = computed(() => (modalMode.value === 'create' ? '新增团队' : '编辑团队'))

function openCreate() {
  modalMode.value = 'create'
  editingId.value = ''
  formState.teamName = ''
  formState.teamCode = ''
  formState.description = ''
  formState.leaderId = undefined
  formState.parentId = '0'
  formState.sort = 0
  formState.status = 1
  modalOpen.value = true
  formRef.value?.clearValidate()
}

function openEdit(record: TeamRecord) {
  modalMode.value = 'edit'
  editingId.value = record.id
  formState.teamName = record.teamName ?? ''
  formState.teamCode = record.teamCode ?? ''
  formState.description = record.description ?? ''
  formState.leaderId = record.leaderId ?? undefined
  formState.parentId = record.parentId ?? '0'
  formState.sort = record.sort ?? 0
  formState.status = record.status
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
    const payload = {
      teamName: formState.teamName,
      teamCode: formState.teamCode || undefined,
      description: formState.description || undefined,
      leaderId: formState.leaderId,
      parentId: formState.parentId || '0',
      sort: formState.sort,
      status: formState.status,
    }
    if (modalMode.value === 'create') {
      await createTeam(payload)
      message.success('团队创建成功')
    } else {
      await updateTeam(editingId.value, payload)
      message.success('团队更新成功')
    }
    modalOpen.value = false
    await loadTeams()
  } catch {
    // 错误提示已由请求拦截器统一处理
  } finally {
    submitting.value = false
  }
}

// ---------- 删除团队 ----------
const deletingId = ref('')

async function handleDelete(record: TeamRecord) {
  deletingId.value = record.id
  try {
    await deleteTeam(record.id)
    message.success('团队已删除')
    await loadTeams()
  } catch {
    // 存在未删除子团队时后端拒绝，提示已由拦截器透出
  } finally {
    deletingId.value = ''
  }
}

// ---------- 团队成员管理 ----------
const membersOpen = ref(false)
const membersLoading = ref(false)
const members = ref<TeamMemberItem[]>([])
const currentTeam = ref<TeamRecord | null>(null)
const addingMember = ref(false)
const addMemberUserId = ref<string>()
const addMemberRole = ref<TeamMemberRole>('member')
const memberActionUserId = ref('')

const memberColumns: TableColumnType[] = [
  { title: '用户', key: 'user' },
  { title: '角色', dataIndex: 'memberRole', key: 'memberRole', width: 100 },
  { title: '加入时间', dataIndex: 'createdAt', key: 'createdAt', width: 170 },
  { title: '操作', key: 'action', width: 170 },
]

/** 可添加的用户：排除已在团队中的用户 */
const addableUserOptions = computed(() => {
  const memberUserIds = new Set(members.value.map((item) => item.userId))
  return users.value
    .filter((user) => !memberUserIds.has(user.id))
    .map((user) => ({
      label: `${user.realName || user.username}（${user.username}）`,
      value: user.id,
    }))
})

function openMembers(record: TeamRecord) {
  currentTeam.value = record
  addMemberUserId.value = undefined
  addMemberRole.value = 'member'
  membersOpen.value = true
  void loadMembers()
}

async function loadMembers() {
  if (!currentTeam.value) return
  membersLoading.value = true
  try {
    members.value = await getTeamMembers(currentTeam.value.id)
  } catch {
    // 错误提示已由请求拦截器统一处理
  } finally {
    membersLoading.value = false
  }
}

/** 添加成员；指定 leader 时会同步团队负责人，需刷新列表 */
async function handleAddMember() {
  if (!currentTeam.value || !addMemberUserId.value) {
    message.warning('请先选择用户')
    return
  }
  addingMember.value = true
  const role = addMemberRole.value
  try {
    await addTeamMember(currentTeam.value.id, {
      userId: addMemberUserId.value,
      memberRole: role,
    })
    message.success('成员添加成功')
    addMemberUserId.value = undefined
    addMemberRole.value = 'member'
    await loadMembers()
    // 指定 leader 时后端会同步团队负责人，刷新团队列表
    if (role === 'leader') void loadTeams()
  } catch {
    // 错误提示已由请求拦截器统一处理
  } finally {
    addingMember.value = false
  }
}

/** leader/member 互转，设为 leader 时同步团队负责人 */
async function handleChangeRole(member: TeamMemberItem, role: TeamMemberRole) {
  if (!currentTeam.value || member.memberRole === role) return
  memberActionUserId.value = member.userId
  try {
    await updateTeamMemberRole(currentTeam.value.id, member.userId, { memberRole: role })
    message.success(role === 'leader' ? '已设为负责人' : '已设为普通成员')
    await loadMembers()
    void loadTeams()
  } catch {
    // 错误提示已由请求拦截器统一处理
  } finally {
    memberActionUserId.value = ''
  }
}

/** 移除成员；团队负责人不可直接移除，后端拒绝时提示透出 */
async function handleRemoveMember(member: TeamMemberItem) {
  if (!currentTeam.value) return
  memberActionUserId.value = member.userId
  try {
    await removeTeamMember(currentTeam.value.id, member.userId)
    message.success('成员已移除')
    await loadMembers()
    void loadTeams()
  } catch {
    // 错误提示已由请求拦截器统一处理
  } finally {
    memberActionUserId.value = ''
  }
}

onMounted(() => {
  void loadTeams()
  void loadUsers()
})
</script>

<template>
  <div class="team-management">
    <a-card :bordered="false" class="team-management__card" title="团队管理">
      <template #extra>
        <div class="team-management__toolbar">
          <a-input-search
            v-model:value="keyword"
            allow-clear
            class="team-management__search"
            placeholder="搜索团队名称"
            @search="handleSearch"
          />
          <a-select
            v-model:value="statusFilter"
            allow-clear
            class="team-management__status"
            :options="[
              { label: '启用', value: 1 },
              { label: '禁用', value: 0 },
            ]"
            placeholder="状态"
            @change="handleSearch"
          />
          <a-button type="primary" @click="openCreate">新增团队</a-button>
        </div>
      </template>

      <a-table
        :columns="columns"
        :data-source="teams"
        :loading="loading"
        :pagination="{
          ...pagination,
          showTotal: (total: number) => `共 ${total} 条`,
        }"
        :row-key="(record: TeamRecord) => record.id"
        :scroll="{ x: 900 }"
        size="middle"
        @change="handleTableChange"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'teamCode'">
            {{ (record as TeamRecord).teamCode || '-' }}
          </template>
          <template v-else-if="column.key === 'leaderId'">
            {{ leaderName(record as TeamRecord) }}
          </template>
          <template v-else-if="column.key === 'description'">
            {{ (record as TeamRecord).description || '-' }}
          </template>
          <template v-else-if="column.key === 'status'">
            <a-switch
              :checked="(record as TeamRecord).status === 1"
              :loading="statusSavingId === (record as TeamRecord).id"
              checked-children="启用"
              un-checked-children="禁用"
              @change="(checked: boolean | string | number) => handleStatusChange(record as TeamRecord, checked ? 1 : 0)"
            />
          </template>
          <template v-else-if="column.key === 'createdAt'">
            {{ formatTime((record as TeamRecord).createdAt) }}
          </template>
          <template v-else-if="column.key === 'action'">
            <a-space>
              <a-button size="small" type="link" @click="openMembers(record as TeamRecord)">成员</a-button>
              <a-button size="small" type="link" @click="openEdit(record as TeamRecord)">编辑</a-button>
              <a-popconfirm
                placement="left"
                title="删除团队将同步清理成员关联，存在子团队时无法删除，确定删除吗？"
                @confirm="handleDelete(record as TeamRecord)"
              >
                <a-button
                  :loading="deletingId === (record as TeamRecord).id"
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

    <!-- 新增 / 编辑团队 -->
    <a-modal
      v-model:open="modalOpen"
      :confirm-loading="submitting"
      :title="modalTitle"
      :width="480"
      destroy-on-close
      @ok="handleSubmit"
    >
      <a-form
        ref="formRef"
        :label-col="{ span: 5 }"
        :model="formState"
        :rules="formRules"
        class="team-management__form"
      >
        <a-form-item label="团队名称" name="teamName">
          <a-input v-model:value="formState.teamName" :maxlength="100" placeholder="如：后端开发组" />
        </a-form-item>
        <a-form-item label="团队编码" name="teamCode">
          <a-input v-model:value="formState.teamCode" :maxlength="50" placeholder="如 BACKEND_TEAM（可选）" />
        </a-form-item>
        <a-form-item label="负责人" name="leaderId">
          <a-select
            v-model:value="formState.leaderId"
            :options="userOptions"
            allow-clear
            placeholder="选择团队负责人（可选）"
            show-search
            option-filter-prop="label"
          />
        </a-form-item>
        <a-form-item label="父团队" name="parentId">
          <a-select v-model:value="formState.parentId" :options="parentOptions" placeholder="默认根团队" />
        </a-form-item>
        <a-form-item label="描述" name="description">
          <a-textarea
            v-model:value="formState.description"
            :maxlength="500"
            :rows="3"
            placeholder="团队职能描述（可选）"
          />
        </a-form-item>
        <a-form-item label="排序" name="sort">
          <a-input-number v-model:value="formState.sort" :min="0" class="team-management__sort" />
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

    <!-- 团队成员管理 -->
    <a-modal
      v-model:open="membersOpen"
      :footer="null"
      :title="`成员管理 - ${currentTeam?.teamName ?? ''}`"
      :width="640"
      destroy-on-close
    >
      <div class="team-management__add-member">
        <a-select
          v-model:value="addMemberUserId"
          :options="addableUserOptions"
          class="team-management__member-select"
          placeholder="选择要加入的用户"
          show-search
          option-filter-prop="label"
        />
        <a-select
          v-model:value="addMemberRole"
          :options="teamMemberRoleOptions"
          class="team-management__member-role"
        />
        <a-button :loading="addingMember" type="primary" @click="handleAddMember">添加</a-button>
      </div>

      <a-table
        :columns="memberColumns"
        :data-source="members"
        :loading="membersLoading"
        :pagination="false"
        :row-key="(record: TeamMemberItem) => record.id"
        size="small"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'user'">
            <a-space>
              <a-avatar :size="24" :src="(record as TeamMemberItem).avatar || undefined">
                {{ ((record as TeamMemberItem).username || '?').slice(0, 1).toUpperCase() }}
              </a-avatar>
              <span>
                {{ (record as TeamMemberItem).realName || (record as TeamMemberItem).username }}
                <span class="team-management__member-account">@{{ (record as TeamMemberItem).username }}</span>
              </span>
            </a-space>
          </template>
          <template v-else-if="column.key === 'memberRole'">
            <a-tag :color="(record as TeamMemberItem).memberRole === 'leader' ? 'blue' : 'default'">
              {{ (record as TeamMemberItem).memberRole === 'leader' ? '负责人' : '普通成员' }}
            </a-tag>
          </template>
          <template v-else-if="column.key === 'createdAt'">
            {{ formatTime((record as TeamMemberItem).createdAt) }}
          </template>
          <template v-else-if="column.key === 'action'">
            <a-space>
              <a-popconfirm
                v-if="(record as TeamMemberItem).memberRole === 'member'"
                title="设为负责人后原负责人将自动降级，确定吗？"
                @confirm="handleChangeRole(record as TeamMemberItem, 'leader')"
              >
                <a-button
                  :loading="memberActionUserId === (record as TeamMemberItem).userId"
                  size="small"
                  type="link"
                >
                  设为负责人
                </a-button>
              </a-popconfirm>
              <a-popconfirm
                v-else
                title="设为普通成员后团队负责人将被清空，确定吗？"
                @confirm="handleChangeRole(record as TeamMemberItem, 'member')"
              >
                <a-button
                  :loading="memberActionUserId === (record as TeamMemberItem).userId"
                  size="small"
                  type="link"
                >
                  设为成员
                </a-button>
              </a-popconfirm>
              <a-popconfirm
                title="团队负责人不可直接移除，需先分配其他成员为负责人，确定移除吗？"
                @confirm="handleRemoveMember(record as TeamMemberItem)"
              >
                <a-button
                  :loading="memberActionUserId === (record as TeamMemberItem).userId"
                  danger
                  size="small"
                  type="link"
                >
                  移除
                </a-button>
              </a-popconfirm>
            </a-space>
          </template>
        </template>
      </a-table>
    </a-modal>
  </div>
</template>

<style scoped>
.team-management__card {
  border-radius: 12px;
}

.team-management__toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
}

.team-management__search {
  width: 200px;
}

.team-management__status {
  width: 110px;
}

.team-management__form {
  padding-top: 12px;
}

.team-management__sort {
  width: 120px;
}

.team-management__add-member {
  display: flex;
  gap: 12px;
  margin-bottom: 16px;
}

.team-management__member-select {
  flex: 1;
}

.team-management__member-role {
  width: 120px;
}

.team-management__member-account {
  margin-left: 4px;
  color: rgba(0, 0, 0, 0.45);
  font-size: 12px;
}
</style>
