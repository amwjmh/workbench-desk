# 权限管理接口对接说明

> 基于 OpenAPI 文档 `http://localhost:3000/openapi/permission-json` 生成，类型与后端 `kh_permission` 实体逐字段对齐。
> 类型定义：`src/types/permission.ts`；API 封装：`src/api/permission.ts`。

## 一、接口清单（10 个，均需 Bearer JWT 鉴权）

| 接口 | 方法 | 封装函数 | 说明 |
|---|---|---|---|
| `/permission/my/menus` | GET | `getMyMenus()` | 当前用户菜单树（聚合角色权限与直接授权，仅 type=1） |
| `/permission/my/codes` | GET | `getMyPermissionCodes()` | 当前用户权限编码集合（`string[]`，供按钮显隐） |
| `/permission/tree` | GET | `getPermissionTree()` | 全量权限树（菜单/按钮/接口三类，软删除不输出） |
| `/permission` | POST | `createPermission(payload)` | 创建权限（ID 由雪花算法生成） |
| `/permission/{id}` | PATCH | `updatePermission(id, payload)` | 部分更新，仅更新传入字段 |
| `/permission/{id}` | DELETE | `deletePermission(id)` | 软删除；仍被角色/用户持有时拒绝 |
| `/permission/role/{roleId}` | GET | `getRolePermissions(roleId)` | 查询角色持有的权限 |
| `/permission/role/{roleId}` | POST | `assignRolePermissions(roleId, payload)` | 分配角色权限（**全量覆盖**） |
| `/permission/user/{userId}` | GET | `getUserDirectPermissions(userId)` | 查询用户直接授权（不含角色聚合） |
| `/permission/user/{userId}` | POST | `assignUserPermissions(userId, payload)` | 分配用户直接授权（**全量覆盖**） |

## 二、数据结构

### 权限记录 `PermissionRecord`

```ts
{
  id: string                // 雪花字符串，避免 JS 精度丢失
  parentId: string          // '0' 为根
  permissionName: string    // 权限名称（≤50）
  permissionCode: string    // 全局唯一，小写冒号分层（≤100），如 document:create
  permissionType: 1 | 2 | 3 // 1 菜单 2 按钮 3 接口
  menuUrl: string | null    // type=1 时填写，如 /admin/users
  apiUrl: string | null     // type=3 时填写，** 前缀匹配、:id 单段占位，如 /api/documents/**
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'ALL' | null
  icon: string | null       // @ant-design/icons-vue 组件名
  sort: number
  status: number            // 0 禁用 1 启用
}
```

- 创建必填：`permissionName` / `permissionCode` / `permissionType`
- 权限树节点 `PermissionTreeNode` = `PermissionRecord` + `children[]`

### 请求体

```ts
// 分配（角色/用户共用，全量覆盖式）
{ permissionIds: string[] }
```

## 三、模块能力边界

| 能力 | 支撑接口 | 说明 |
|---|---|---|
| 菜单级权限（路由动态加载） | `my/menus` | 项目已实现：`router/index.ts` 登录守卫按菜单树 `menuUrl` 动态注册路由 |
| 按钮级权限 | `my/codes` | 返回编码集合，前端 `v-permission` 或 `includes()` 控制显隐 |
| 权限点管理（CRUD） | `tree` / `create` / `update` / `delete` | 菜单、按钮、接口三类节点统一维护 |
| 角色权限分配 | `role/{roleId}` GET/POST | 全量覆盖式，提交前先 GET 回显 |
| 用户直接授权 | `user/{userId}` GET/POST | 不经过角色的附加授权，同样全量覆盖 |
| 接口级鉴权 | — | 由后端网关/守卫按 `apiUrl` + `method` 校验，前端无需处理 |
| 权限校验（前端兜底） | `my/codes` | 仅用于界面显隐，不能替代后端鉴权 |

## 四、调用示例

### 1. 按钮级权限控制

```ts
import { getMyPermissionCodes } from '@/api/permission'

const codes = ref<string[]>([])

onMounted(async () => {
  codes.value = await getMyPermissionCodes()
})

const canCreate = computed(() => codes.value.includes('document:create'))
```

```html
<a-button v-if="canCreate">创建文档</a-button>
```

### 2. 全量权限树 + 类型筛选

```ts
import { getPermissionTree } from '@/api/permission'

const tree = await getPermissionTree()

/** 深度优先筛选 type=2 的按钮权限 */
function collectButtons(nodes: PermissionTreeNode[], out: PermissionTreeNode[] = []) {
  for (const node of nodes) {
    if (node.permissionType === 2) out.push(node)
    if (node.children.length) collectButtons(node.children, out)
  }
  return out
}
```

### 3. 创建权限点（按类型填写不同字段）

```ts
import { createPermission } from '@/api/permission'

// 菜单权限：填 menuUrl
await createPermission({
  permissionName: '用户管理',
  permissionCode: 'system:user',
  permissionType: 1,
  parentId: '4000000000000000005', // 挂在「系统管理」下
  menuUrl: '/admin/users',
  icon: 'UserOutlined',
  sort: 1,
})

// 按钮权限：无需 URL
await createPermission({
  permissionName: '删除用户',
  permissionCode: 'system:user:delete',
  permissionType: 2,
  parentId: '4000000000000000021',
})

// 接口权限：填 apiUrl + method
await createPermission({
  permissionName: '删除用户接口',
  permissionCode: 'api:user:delete',
  permissionType: 3,
  apiUrl: '/api/user/:id',
  method: 'DELETE',
})
```

### 4. 角色权限分配（GET 回显 → 勾选 → POST 全量覆盖）

```ts
import { assignRolePermissions, getRolePermissions } from '@/api/permission'

const roleId = '2000000000000000003'

// 回显已持有权限
const owned = await getRolePermissions(roleId)
const checkedIds = owned.map((p) => p.id)

// 勾选调整后提交（后端全量覆盖，未提交的权限将被移除）
const latest = await assignRolePermissions(roleId, {
  permissionIds: checkedIds,
})
```

### 5. 用户直接授权

```ts
import { assignUserPermissions, getUserDirectPermissions } from '@/api/permission'

const owned = await getUserDirectPermissions(userId) // 仅直接授权，不含角色聚合
await assignUserPermissions(userId, { permissionIds: ['4000000000000000011'] })
```

### 6. 更新与删除

```ts
import { deletePermission, updatePermission } from '@/api/permission'

await updatePermission(id, { status: 0 }) // 仅禁用，其余字段不变

try {
  await deletePermission(id) // 仍被角色/用户持有时后端返回错误
} catch (error) {
  // 错误信息已由 axios 拦截器统一弹出（RequestError.message 可直接展示）
}
```

## 五、认证与错误处理

- **认证**：全部接口需 `Authorization: Bearer <accessToken>`，由 `src/utils/request.ts` 请求拦截器自动携带；401 时自动刷新重试，刷新失败跳转登录页。
- **错误码**（NestJS 标准 `{message, error, statusCode}`）：
  - `400` 请求参数错误（如 permissionCode 格式不合法）
  - `401` 未登录 / token 失效
  - `409` 数据冲突（permissionCode 全局唯一冲突）
  - 删除被持有权限时后端返回业务错误，`message` 已由拦截器透出
- 拦截器已统一处理错误提示；调用方一般只需 `catch` 兜底，无需重复弹窗。

## 六、注意事项

1. **全量覆盖语义**：两个分配接口均为全量覆盖，提交前务必先 GET 回显，避免误删已有授权。
2. **ID 均为雪花字符串**：后端 BIGINT → TS 字符串承载，严禁转为 Number。
3. **软删除**：权限删除为标记删除，仍被持有时会拒绝，需先在各角色/用户授权中解除。
4. **动态路由**：新增 `menuUrl` 后，前端 `router/index.ts` 的 `viewMap` 需补充对应组件映射，未映射的菜单回落到占位页。
