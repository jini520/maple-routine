// 웹의 jest 설정. 저장소 루트의 `jest.config.js` 가 이 파일을 project 하나로 읽는다.
//
// `next/jest` 가 Next 와 같은 SWC 변환과 `next.config.ts` 를 쓰게 한다. 웹 코드를 빌드와 다른 변환으로 시험하지 않으려는 것이다.
const path = require('node:path')

const nextJest = require('next/jest')

module.exports = nextJest({ dir: __dirname })({
  displayName: 'web',
  rootDir: __dirname,
  roots: ['<rootDir>/src', '<rootDir>/scripts'],
  // 빌드 뒤에 node 로 바로 도는 `scripts/` 는 `.mjs` 라, 기본 이름 규칙에 없는 `.test.mjs` 를 더한다.
  testMatch: ['**/*.test.[jt]s?(x)', '**/*.test.mjs'],
  testEnvironment: 'node',
  // 웹도 앱처럼 게임 데이터 표를 빈 값으로 켜고 서버에서 받는다. 테스트는 앱과 같은 fixture 판으로 바꿔 실제 값으로 돈다.
  moduleNameMapper: {
    '/game-data/initial$': path.join(__dirname, '../../packages/core/__fixtures__/game-data/initial.ts'),
  },
})
