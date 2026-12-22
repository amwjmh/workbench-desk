import axios, {
  AxiosError,
  type AxiosInstance,
  type AxiosRequestConfig,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios'
import { message } from 'ant-design-vue'
import router from '@/router'
import { authStore } from '@/stores/auth'
import type { ApiErrorBody, TokenPair } from '@/types/auth'

declare module 'axios' {
  export interface AxiosRequestConfig {
    /** 不携带 Authorization 请求头（用于登录、刷新等公开接口） */
    skipAuth?: boolean
    /** 401 时不尝试刷新 token，也不触发登出跳转（用于登录接口） */
    skipAuthRefresh?: boolean
    /** 不弹出全局错误提示，由调用方自行处理 */
    silent?: boolean
    /** 内部标记：该请求是否已使用刷新后的 token 重试过 */
    _retried?: boolean
  }
}

/** 统一后的请求错误，message 可直接用于界面展示 */
export interface RequestError extends Error {
  status?: number
  code?: string
}

const baseURL = import.meta.env.VITE_API_BASE_URL || '/api'
const timeout = Number(import.meta.env.VITE_API_TIMEOUT) || 10000

function getServerMessage(body?: ApiErrorBody): string {
  const raw = body?.message
  if (Array.isArray(raw)) return raw.join('；')
  return typeof raw === 'string' ? raw : ''
}

function resolveErrorMessage(error: AxiosError<ApiErrorBody>): string {
  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
    return '请求超时，请检查网络后重试'
  }
  if (!error.response) {
    return '网络异常，请检查网络连接后重试'
  }
  const status = error.response.status
  const serverMessage = getServerMessage(error.response.data)
  if (status >= 500) return '服务器异常，请稍后重试'
  if (serverMessage) return serverMessage
  switch (status) {
    case 400:
      return '请求参数错误'
    case 401:
      return '登录状态已失效，请重新登录'
    case 403:
      return '没有权限访问该资源'
    case 404:
      return '请求的资源不存在'
    case 409:
      return '数据冲突，请稍后重试'
    case 429:
      return '操作过于频繁，请稍后重试'
    default:
      return `请求失败（${status}）`
  }
}

function toRequestError(error: AxiosError<ApiErrorBody>): RequestError {
  const result = new Error(resolveErrorMessage(error)) as RequestError
  result.status = error.response?.status
  result.code = error.code
  return result
}

const service: AxiosInstance = axios.create({
  baseURL,
  timeout,
  headers: {
    'Content-Type': 'application/json;charset=utf-8',
  },
})

// 请求拦截：统一为受保护接口携带 Bearer token
service.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = authStore.accessToken
    if (token && !config.skipAuth) {
      config.headers.set('Authorization', `Bearer ${token}`)
    }
    return config
  },
  (error: AxiosError) => Promise.reject(error),
)

let refreshPromise: Promise<string> | null = null

/** 使用 refresh token 换取新的双 token，并发 401 共用同一次刷新请求 */
function refreshAccessToken(): Promise<string> {
  if (refreshPromise) return refreshPromise
  const refreshToken = authStore.refreshToken
  refreshPromise = axios
    .post<TokenPair>(
      `${baseURL.replace(/\/$/, '')}/auth/refresh`,
      { refreshToken },
      { timeout, headers: { 'Content-Type': 'application/json;charset=utf-8' } },
    )
    .then(({ data }) => {
      if (!data?.accessToken || !data?.refreshToken) {
        throw new Error('刷新登录状态失败')
      }
      authStore.setTokens(data)
      return data.accessToken
    })
    .finally(() => {
      refreshPromise = null
    })
  return refreshPromise
}

let redirecting = false

/** 清理登录状态并跳转登录页（保留当前地址便于登录后回跳） */
function handleUnauthorized() {
  authStore.clear()
  const current = router.currentRoute.value
  if (current.name === 'login' || redirecting) return
  redirecting = true
  message.error('登录已失效，请重新登录')
  const redirect = current.fullPath || undefined
  void router
    .replace({ name: 'login', query: redirect ? { redirect } : {} })
    .finally(() => {
      redirecting = false
    })
}

// 响应拦截：统一处理 401 刷新重试、登出跳转与错误提示
service.interceptors.response.use(
  (response: AxiosResponse) => response,
  async (error: AxiosError<ApiErrorBody>) => {
    const config = error.config
    const status = error.response?.status

    if (status === 401 && config && !config.skipAuthRefresh && !config.skipAuth) {
      if (!config._retried && authStore.refreshToken) {
        config._retried = true
        try {
          const token = await refreshAccessToken()
          config.headers.set('Authorization', `Bearer ${token}`)
          return await service.request(config)
        } catch {
          // 刷新失败：清理状态并跳转登录页
        }
      }
      handleUnauthorized()
      return Promise.reject(toRequestError(error))
    }

    const requestError = toRequestError(error)
    if (!config?.silent) {
      message.error(requestError.message)
    }
    return Promise.reject(requestError)
  },
)

export function request<T = unknown>(config: AxiosRequestConfig): Promise<T> {
  return service.request<unknown, AxiosResponse<T>>(config).then((res) => res.data)
}

export function get<T = unknown>(
  url: string,
  params?: Record<string, unknown>,
  config?: AxiosRequestConfig,
): Promise<T> {
  return request<T>({ url, method: 'GET', params, ...config })
}

export function post<T = unknown>(
  url: string,
  data?: unknown,
  config?: AxiosRequestConfig,
): Promise<T> {
  return request<T>({ url, method: 'POST', data, ...config })
}

export function patch<T = unknown>(
  url: string,
  data?: unknown,
  config?: AxiosRequestConfig,
): Promise<T> {
  return request<T>({ url, method: 'PATCH', data, ...config })
}

export function put<T = unknown>(
  url: string,
  data?: unknown,
  config?: AxiosRequestConfig,
): Promise<T> {
  return request<T>({ url, method: 'PUT', data, ...config })
}

export function del<T = unknown>(
  url: string,
  params?: Record<string, unknown>,
  config?: AxiosRequestConfig,
): Promise<T> {
  return request<T>({ url, method: 'DELETE', params, ...config })
}

export default service
