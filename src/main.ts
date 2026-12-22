import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import { initRemAdapter } from './utils/rem'
import 'ant-design-vue/dist/reset.css'
import './style.css'

initRemAdapter()

const app = createApp(App)

app.use(router)
app.mount('#app')
