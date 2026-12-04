import { setDefaultResultOrder } from 'node:dns'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// 在本机优先使用 IPv4，让浏览器通过 localhost 访问开发服务。
setDefaultResultOrder('ipv4first')

export default defineConfig({
  plugins: [react()],
  server: { host: 'localhost', port: 5173, strictPort: true },
})
