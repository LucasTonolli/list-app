import { fileURLToPath } from 'node:url'
import { mergeConfig, defineConfig, configDefaults } from 'vitest/config'
import viteConfig from './vite.config'

/**
 * No Windows o diretório atual pode chegar como `c:\...` (ex.: terminal do VS Code). Com a letra
 * do drive em minúscula, o Vitest carrega duas cópias de si mesmo e todo teste falha com
 * "failed to find the current suite". Os workers herdam o cwd, então ele é corrigido aqui.
 */
const cwd = process.cwd()
const normalizedCwd = cwd.replace(/^[a-z]:/, (drive) => drive.toUpperCase())
if (cwd !== normalizedCwd) process.chdir(normalizedCwd)

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      exclude: [...configDefaults.exclude, 'e2e/**'],
      root: fileURLToPath(new URL('./', import.meta.url)),
      setupFiles: ['./src/test/setup.ts'],
      env: {
        VITE_API_BASE_URL: 'https://api.test/api/v1',
        VITE_BASE_URL: 'https://app.test',
      },
    },
  }),
)
