/** 登录请求参数（POST /auth/login） */
export interface LoginPayload {
  /** 邮箱 */
  email: string
  /** 密码 */
  password: string
}

/** 登录 / 刷新接口返回的双 token 结构 */
export interface TokenPair {
  accessToken: string
  refreshToken: string
  tokenType: string
  expiresIn: number
}

/** 刷新 token 请求参数（POST /auth/refresh） */
export interface RefreshTokenPayload {
  refreshToken: string
}

/** 用户信息（GET /user/:id） */
export interface UserInfo {
  id: string
  username: string
  email: string
  realName: string | null
  avatar: string | null
  emailVerified: number
  status: number
  lastLoginAt: string | null
  createdAt: string
  updatedAt: string
}

/** 后端错误响应结构 */
export interface ApiErrorBody {
  message?: string | string[]
  error?: string
  statusCode?: number
}
