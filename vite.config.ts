import { fileURLToPath, URL } from 'node:url'
import vue from '@vitejs/plugin-vue'
import pxtorem from 'postcss-pxtorem'
import { defineConfig } from 'vite'
import Components from 'unplugin-vue-components/vite'
import { AntDesignVueResolver } from 'unplugin-vue-components/resolvers'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    Components({
      resolvers: [
        AntDesignVueResolver({
          importStyle: false,
        }),
      ],
      dts: 'src/components.d.ts',
    }),
  ],
  css: {
    postcss: {
      plugins: [
        pxtorem({
          // 与 src/utils/rem.ts 中的基准一致：1rem = 16px（1920 设计稿）
          rootValue: 14,
          unitPrecision: 5,
          propList: ['*'],
          // 1px 细边框保持固定，不随视口缩放
          minPixelValue: 2,
          // 排除第三方组件库（如 ant-design-vue 的 reset.css）
          exclude: /node_modules/,
        }),
      ],
    },
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    open: false,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
})
