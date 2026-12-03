import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// 纯静态前端：构建产物 dist/ 可直接放到任意静态服务器或对象存储
export default defineConfig({
  plugins: [react()],
  base: './',
})
