import { get, post, patch, del } from '@/utils/request'
import type {
  AddTeamMemberPayload,
  TeamMemberItem,
  TeamMemberRole,
  TeamPageQuery,
  TeamPageResult,
  TeamRecord,
  UpdateTeamMemberRolePayload,
  UpdateTeamPayload,
  CreateTeamPayload,
} from '@/types/team'

/** 分页查询团队列表（仅未删除团队，sort 升序 + 创建时间倒序）：GET /team */
export function getTeams(params: TeamPageQuery) {
  return get<TeamPageResult>('/team', params as Record<string, unknown>)
}

/** 查询团队详情：GET /team/:id */
export function getTeamInfo(id: string) {
  return get<TeamRecord>(`/team/${encodeURIComponent(id)}`)
}

/** 创建团队（ID 由后端雪花算法生成）：POST /team */
export function createTeam(payload: CreateTeamPayload) {
  return post<TeamRecord>('/team', payload)
}

/** 更新团队（只更新传入的字段）：PATCH /team/:id */
export function updateTeam(id: string, payload: UpdateTeamPayload) {
  return patch<TeamRecord>(`/team/${encodeURIComponent(id)}`, payload)
}

/**
 * 删除团队（软删除，同步清理成员关联）：DELETE /team/:id
 * 存在未删除子团队时后端拒绝删除
 */
export function deleteTeam(id: string) {
  return del<void>(`/team/${encodeURIComponent(id)}`)
}

/** 查询团队成员列表（含用户名、姓名、头像，按加入时间升序）：GET /team/:id/members */
export function getTeamMembers(id: string) {
  return get<TeamMemberItem[]>(`/team/${encodeURIComponent(id)}/members`)
}

/** 添加团队成员（同一团队同一用户仅一条关联）：POST /team/:id/members */
export function addTeamMember(id: string, payload: AddTeamMemberPayload) {
  return post<TeamMemberItem>(`/team/${encodeURIComponent(id)}/members`, payload)
}

/**
 * 分配成员角色（leader/member 互转）：PATCH /team/:id/members/:userId
 * 设为 leader 时原负责人自动降级并同步 kh_team.leaderId
 */
export function updateTeamMemberRole(id: string, userId: string, payload: UpdateTeamMemberRolePayload) {
  return patch<TeamMemberItem>(
    `/team/${encodeURIComponent(id)}/members/${encodeURIComponent(userId)}`,
    payload,
  )
}

/** 移除团队成员（团队负责人不可直接移除，需先分配其他成员为 leader）：DELETE /team/:id/members/:userId */
export function removeTeamMember(id: string, userId: string) {
  return del<void>(
    `/team/${encodeURIComponent(id)}/members/${encodeURIComponent(userId)}`,
  )
}

/** 成员角色选项（供下拉选择） */
export const teamMemberRoleOptions: { label: string; value: TeamMemberRole }[] = [
  { label: '负责人', value: 'leader' },
  { label: '普通成员', value: 'member' },
]
