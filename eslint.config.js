import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['docs', './src/components/ui/']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    rules: {
      // Отключаем строгое правило set-state-in-effect для случаев инициализации и сброса.
      // Правило существует только в eslint-plugin-react-hooks 7.0.x (зафиксирован в package.json);
      // при апгрейде до 7.1+ эту строку нужно удалить — правило там вынесено из плагина.
      'react-hooks/set-state-in-effect': 'off',
    },
  },
  // Настройки для тестовых файлов
  {
    files: ['**/__tests__/**/*.{ts,tsx}', '**/*.test.{ts,tsx}', '**/*.spec.{ts,tsx}'],
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.vitest,
        describe: 'readonly',
        it: 'readonly',
        expect: 'readonly',
        vi: 'readonly',
        beforeEach: 'readonly',
        afterEach: 'readonly',
        beforeAll: 'readonly',
        afterAll: 'readonly',
      },
    },
    rules: {
      // Разрешить console в тестах для отладки
      'no-console': 'off',
      // Разрешить any в тестах для моков
      '@typescript-eslint/no-explicit-any': 'off',
      // Разрешить неиспользуемые переменные (для импортов тестовых утилит)
      '@typescript-eslint/no-unused-vars': ['warn', {
        'argsIgnorePattern': '^_',
        'varsIgnorePattern': '^_|^React$'
      }],
    },
  },
])
