import js from '@eslint/js'
import globals from 'globals'
import tseslint from 'typescript-eslint'

// 저장소 루트의 린트 설정. ESLint 는 파일마다 가장 가까운 설정 파일을 쓰므로, 앱 파일은 apps/mobile/eslint.config.mjs 가
// 맡고 이 파일은 루트에 남은 소스(`__tests__/` · `ota/` · `scripts/` · `site/` · `workers/`)를 맡는다.
//
// 확장자가 `.mjs` 인 이유: 루트 `package.json` 에 `type: module` 이 없다. 이 파일은 `import` 를 쓰므로 확장자로 ESM 을 말한다.
export default tseslint.config(
  // `.claude/` 에는 워크트리 사본이 있다. 사본은 사본의 설정으로 린트되어야 하므로 여기서 뺀다. `dist-site/` 는 사이트 빌드 결과물이다.
  {
    ignores: ['dist-site', 'phases', '.claude'],
  },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2023,
      globals: globals.browser,
      // 저장소에 설정 파일이 둘 이상이라 typescript-eslint 가 tsconfig 의 기준 폴더를 스스로 못 정한다. 이 파일의 폴더로 못박는다.
      parserOptions: { tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      // 나머지 전개로 칸 하나를 빼려고 받은 이름은 안 쓰는 변수가 아니다.
      '@typescript-eslint/no-unused-vars': ['error', { ignoreRestSiblings: true }],
    },
  },
  // 테스트는 jest 의 CJS 관례를 따른다. 이유는 apps/mobile/eslint.config.mjs 의 같은 규칙 위 주석에 있다.
  {
    files: ['**/__tests__/**/*.{ts,tsx}', '**/*.spec.{ts,tsx}', '**/*.test.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
      'no-var': 'off',
    },
  },
)
