<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { message } from 'ant-design-vue'
import type { FormInstance, Rule } from 'ant-design-vue/es/form'
import { LockOutlined, MailOutlined } from '@ant-design/icons-vue'
import { login } from '@/api/auth'
import { authStore } from '@/stores/auth'
import { resolveRedirect } from '@/router'

const route = useRoute()
const router = useRouter()

const formRef = ref<FormInstance>()
const loading = ref(false)
const errorText = ref('')

const formModel = reactive({
  email: '',
  password: '',
})

const rules: Record<string, Rule[]> = {
  email: [
    { required: true, message: '请输入邮箱', trigger: 'blur' },
    { type: 'email', message: '请输入正确的邮箱格式', trigger: ['blur', 'change'] },
    { max: 100, message: '邮箱长度不能超过 100 个字符', trigger: 'blur' },
  ],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    { min: 6, max: 255, message: '密码长度需在 6-255 个字符之间', trigger: 'blur' },
  ],
}

function handleValuesChange() {
  errorText.value = ''
}

async function handleSubmit() {
  if (loading.value) return
  errorText.value = ''
  try {
    await formRef.value?.validate()
  } catch {
    return
  }

  loading.value = true
  try {
    const tokens = await login({
      email: formModel.email.trim(),
      password: formModel.password,
    })
    authStore.setTokens(tokens)
    message.success('登录成功')
    await router.replace(resolveRedirect(route.query.redirect))
  } catch (error) {
    errorText.value = error instanceof Error ? error.message : '登录失败，请稍后重试'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="login-page">
    <div class="login-card">
      <div class="login-header">
        <h1 class="login-title">Workbench Desk</h1>
        <p class="login-subtitle">登录你的工作台账号</p>
      </div>

      <a-alert
        v-if="errorText"
        class="login-error"
        type="error"
        show-icon
        :message="errorText"
      />

      <a-form
        ref="formRef"
        :model="formModel"
        :rules="rules"
        layout="vertical"
        :disabled="loading"
        @finish="handleSubmit"
        @finish-failed="() => undefined"
      >
        <a-form-item label="邮箱" name="email">
          <a-input
            v-model:value="formModel.email"
            size="large"
            placeholder="请输入邮箱，如 zhangsan@example.com"
            autocomplete="username"
            allow-clear
            @change="handleValuesChange"
          >
            <template #prefix>
              <MailOutlined />
            </template>
          </a-input>
        </a-form-item>

        <a-form-item label="密码" name="password">
          <a-input-password
            v-model:value="formModel.password"
            size="large"
            placeholder="请输入密码"
            autocomplete="current-password"
            @change="handleValuesChange"
          >
            <template #prefix>
              <LockOutlined />
            </template>
          </a-input-password>
        </a-form-item>

        <a-form-item class="login-submit">
          <a-button type="primary" html-type="submit" size="large" block :loading="loading">
            {{ loading ? '登录中...' : '登 录' }}
          </a-button>
        </a-form-item>
      </a-form>

      <p class="login-tip">请使用注册邮箱与密码登录</p>
    </div>
  </div>
</template>

<style scoped>
.login-page {
  min-height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: linear-gradient(135deg, #eef4ff 0%, #f7f9fc 45%, #e9f7f4 100%);
}

.login-card {
  width: 100%;
  max-width: 420px;
  padding: 36px 32px 24px;
  background: #fff;
  border-radius: 16px;
  box-shadow: 0 18px 48px rgba(15, 35, 95, 0.1);
}

.login-header {
  margin-bottom: 24px;
  text-align: center;
}

.login-title {
  margin: 0;
  font-size: 26px;
  font-weight: 700;
  color: #0f235f;
  letter-spacing: 0.5px;
}

.login-subtitle {
  margin: 8px 0 0;
  font-size: 14px;
  color: #6b7a99;
}

.login-error {
  margin-bottom: 20px;
}

.login-submit {
  margin-top: 8px;
  margin-bottom: 12px;
}

.login-tip {
  margin: 0;
  font-size: 12px;
  color: #9aa5b8;
  text-align: center;
}
</style>
