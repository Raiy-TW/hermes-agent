import { configDefaults, defineConfig, mergeConfig } from 'vitest/config'

import viteConfig from './vite.config'

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      exclude: [
        ...configDefaults.exclude,
        'build/**',
        'dist/**',
        'electron/**/*.test.cjs',
        'scripts/**/*.test.cjs'
      ],
      setupFiles: ['./src/test/setup.ts']
    }
  })
)
