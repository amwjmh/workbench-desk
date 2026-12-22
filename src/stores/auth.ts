import { reactive } from 'vue'
import type { TokenPair, UserInfo } from '@/types/auth'
import { decodeJwt, isTokenExpired } from '@/utils/jwt'

const STORAGE_KEY = 'workbench_desk_auth'

interface AuthState {
  accessToken: string
  refreshToken: string
  tokenType: string
  expiresIn: number
  user: UserInfo | null
}

const emptyState = (): AuthState => ({
  accessToken: '',
  refreshToken: '',
  tokenType: 'Bearer',
  expiresIn: 0,
  user: null,
})

/** 从 localStorage 恢复登录状态，保证刷新页面后不掉线 */
function loadState(): AuthState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return emptyState()
    const parsed = JSON.parse(raw) as Partial<AuthState>
    if (typeof parsed.accessToken !== 'string' || typeof parsed.refreshToken !== 'string') {
      return emptyState()
    }
    return {
      accessToken: parsed.accessToken,
      refreshToken: parsed.refreshToken,
      tokenType: typeof parsed.tokenType === 'string' ? parsed.tokenType : 'Bearer',
      expiresIn: typeof parsed.expiresIn === 'number' ? parsed.expiresIn : 0,
      user: parsed.user && typeof parsed.user === 'object' ? parsed.user : null,
    }
  } catch {
    return emptyState()
  }
}

const state = reactive<AuthState>(loadState())

function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

export const authStore = {
  get accessToken() {
    return state.accessToken
  },
  get refreshToken() {
    return state.refreshToken
  },
  get user() {
    return state.user
  },
  /** 当前登录用户 ID：优先取用户信息，其次从 access token 的 sub 解析 */
  get userId(): string | null {
    return state.user?.id ?? decodeJwt(state.accessToken)?.sub ?? null
  },
  /** 判断本地是否仍持有可用的登录凭证 */
  hasValidSession(): boolean {
    const accessValid = !!state.accessToken && !isTokenExpired(state.accessToken)
    const refreshValid = !!state.refreshToken && !isTokenExpired(state.refreshToken)
    if (accessValid || refreshValid) return true
    if (state.accessToken || state.refreshToken) {
      this.clear()
    }
    return false
  },
  setTokens(tokens: TokenPair) {
    state.accessToken = tokens.accessToken
    state.refreshToken = tokens.refreshToken
    state.tokenType = tokens.tokenType || 'Bearer'
    state.expiresIn = tokens.expiresIn || 0
    persist()
  },
  setUser(user: UserInfo) {
    state.user = user
    persist()
  },
  clear() {
    state.accessToken = ''
    state.refreshToken = ''
    state.tokenType = 'Bearer'
    state.expiresIn = 0
    state.user = null
    localStorage.removeItem(STORAGE_KEY)
  },
}
