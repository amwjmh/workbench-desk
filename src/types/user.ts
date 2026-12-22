import type { UserInfo } from '@/types/auth'

/** 用户记录（GET /user 列表项与 GET /user/:id 返回结构一致） */
export type UserRecord = UserInfo

/** 创建用户请求体（POST /user，name/email/password 均必填） */
export interface CreateUserPayload {
  /** 用户名，全局唯一，最长 50 字符 */
  name: string
  /** 邮箱，业务层唯一校验，最长 100 字符 */
  email: string
  /** 密码，6-255 字符，后端 bcrypt 哈希存储 */
  password: string
}

/** 更新用户请求体（PATCH /user/:id，仅更新传入字段） */
export interface UpdateUserPayload {
  name?: string
  email?: string
  password?: string
}
