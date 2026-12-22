/** 团队记录（分页列表项与详情结构一致，对应 kh_team 表） */
export interface TeamRecord {
  /** 团队ID（雪花字符串） */
  id: string
  /** 团队名称 */
  teamName: string
  /** 团队编码（未删除团队内唯一） */
  teamCode: string | null
  /** 描述 */
  description: string | null
  /** 负责人用户ID（雪花字符串） */
  leaderId: string | null
  /** 父团队ID，'0' 为根团队 */
  parentId: string
  /** 排序值 */
  sort: number
  /** 状态 0 禁用 1 启用 */
  status: number
  createdAt: string
  updatedAt: string
}

/** 分页查询团队列表请求参数（GET /team） */
export interface TeamPageQuery {
  /** 页码，从 1 开始 */
  page?: number
  /** 每页条数 */
  pageSize?: number
  /** 按团队名称模糊搜索 */
  keyword?: string
  /** 按状态过滤 */
  status?: number
  /** 按父团队ID过滤，'0' 表示根团队 */
  parentId?: string
}

/** 分页查询团队列表响应（GET /team） */
export interface TeamPageResult {
  list: TeamRecord[]
  total: number
  page: number
  pageSize: number
}

/** 成员角色：leader 负责人 / member 普通成员 */
export type TeamMemberRole = 'leader' | 'member'

/** 团队成员记录（GET /team/:id/members，关联 kh_user 展示字段） */
export interface TeamMemberItem {
  /** 关联ID（雪花字符串） */
  id: string
  /** 团队ID */
  teamId: string
  /** 用户ID */
  userId: string
  /** 成员角色 */
  memberRole: TeamMemberRole
  /** 加入时间（按加入时间升序返回） */
  createdAt: string
  /** 用户登录名 */
  username: string
  /** 用户姓名 */
  realName: string | null
  /** 用户头像 */
  avatar: string | null
}

/** 创建团队请求体（POST /team，仅 teamName 必填） */
export interface CreateTeamPayload {
  /** 团队名称，最长 100 字符 */
  teamName: string
  /** 团队编码，未删除团队内唯一，最长 50 字符 */
  teamCode?: string
  /** 描述，最长 500 字符 */
  description?: string
  /** 负责人用户ID */
  leaderId?: string
  /** 父团队ID，'0' 为根团队 */
  parentId?: string
  /** 排序值 */
  sort?: number
  /** 状态 0 禁用 1 启用 */
  status?: number
}

/** 更新团队请求体（PATCH /team/:id，仅更新传入字段） */
export interface UpdateTeamPayload {
  teamName?: string
  teamCode?: string
  description?: string
  leaderId?: string
  parentId?: string
  sort?: number
  status?: number
}

/** 添加团队成员请求体（POST /team/:id/members） */
export interface AddTeamMemberPayload {
  /** 要加入的用户ID */
  userId: string
  /** 成员角色，指定 leader 时同步团队负责人 */
  memberRole?: TeamMemberRole
}

/** 分配成员角色请求体（PATCH /team/:id/members/:userId） */
export interface UpdateTeamMemberRolePayload {
  /** 目标成员角色，leader/member 互转并同步团队负责人 */
  memberRole: TeamMemberRole
}
