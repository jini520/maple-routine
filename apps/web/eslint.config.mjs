import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import tseslint from 'typescript-eslint'

// 웹의 린트 설정. ESLint 는 파일마다 가장 가까운 설정 파일을 쓰므로 저장소 루트에서 돌려도 웹 파일은 이 설정으로 린트된다.
// 규칙은 core 와 같다. 웹 화면의 글자 부품 규칙은 화면을 만들 때 더한다.
//
// 확장자가 `.mjs` 인 이유: 웹 `package.json` 에 `type: module` 이 없다. 이 파일은 `import` 를 쓰므로 확장자로 ESM 을 말한다.
export default tseslint.config(
  // `next build` 가 만드는 것. `.next/` 는 빌드 사본, `out/` 은 내보낸 정적 파일, `next-env.d.ts` 는 Next 가 다시 쓰는 타입 참조다.
  {
    ignores: ['.next', 'out', 'next-env.d.ts'],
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
    plugins: {
      'react-hooks': reactHooks,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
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
