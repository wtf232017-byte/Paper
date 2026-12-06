import { setDefaultResultOrder } from 'node:dns'
import { cpSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// 在本机优先使用 IPv4，让浏览器通过 localhost 访问开发服务。
setDefaultResultOrder('ipv4first')

// 这些文件由 PDF.js 按名称按需加载，开发和构建均从本站提供。
const publicDir = 'node_modules/.cache/papercollider-public'
for (const folder of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) {
  cpSync(`node_modules/pdfjs-dist/${folder}`, `${publicDir}/pdf-assets/${folder}`, { recursive: true })
}

export default defineConfig({
  publicDir,
  plugins: [react()],
  server: { host: 'localhost', port: 5173, strictPort: true },
})
