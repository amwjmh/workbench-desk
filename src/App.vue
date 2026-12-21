<script setup lang="ts">
import { ref } from 'vue'
import { message } from 'ant-design-vue'
import zhCN from 'ant-design-vue/es/locale/zh_CN'
import dayjs from 'dayjs'
import 'dayjs/locale/zh-cn'

dayjs.locale('zh-cn')

const dateValue = ref(dayjs())

function handleClick() {
  message.success('Ant Design Vue 已就绪')
}
</script>

<template>
  <a-config-provider :locale="zhCN">
    <a-layout class="app-layout">
      <a-layout-header class="app-header">
        <span class="app-title">Workbench Desk</span>
      </a-layout-header>
      <a-layout-content class="app-content">
        <a-card title="项目已初始化" :bordered="false">
          <p>Vue 3 + TypeScript + Vite + Ant Design Vue</p>
          <a-space size="middle" wrap>
            <a-button type="primary" @click="handleClick">点我试试</a-button>
            <a-date-picker v-model:value="dateValue" />
            <a-tag color="blue">ant-design-vue</a-tag>
          </a-space>
        </a-card>
      </a-layout-content>
    </a-layout>
  </a-config-provider>
</template>

<style scoped>
.app-layout {
  min-height: 100%;
}

.app-header {
  display: flex;
  align-items: center;
  background: #001529;
}

.app-title {
  color: #fff;
  font-size: 18px;
  font-weight: 600;
}

.app-content {
  padding: 24px;
}
</style>
