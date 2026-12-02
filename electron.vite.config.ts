import { resolve } from 'node:path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  main: {
    build: {
      // electron-store (v10+) chỉ có bản ESM, còn main build ra CJS
      // => bundle thẳng electron-store vào main thay vì để require lúc chạy.
      externalizeDeps: { exclude: ['electron-store'] }
    }
  },
  preload: {
    build: {
      // Preload chạy trong sandbox: không require được file tương đối,
      // nên mỗi preload phải là một bundle độc lập.
      isolatedEntries: true,
      rolldownOptions: {
        input: {
          pet: resolve('src/preload/pet.ts'),
          settings: resolve('src/preload/settings.ts')
        }
      }
    }
  },
  renderer: {
    root: resolve('src/renderer'),
    plugins: [react()],
    build: {
      rolldownOptions: {
        input: {
          pet: resolve('src/renderer/pet/index.html'),
          settings: resolve('src/renderer/settings/index.html')
        }
      }
    }
  }
})
