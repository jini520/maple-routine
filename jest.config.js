// 저장소 전체의 jest 설정. 저장소 루트에서 `pnpm test`(또는 `pnpm exec jest <경로>`)로 돌린다.
//
// 패키지마다 project 를 하나씩 둔다. 앱 · 웹 · core 는 자기 폴더의 `jest.config.js` 를 쓰고, 저장소 규칙 테스트(`__tests__/`)와
// 루트 스크립트 · `ota/` 의 테스트는 아래 `repo` project 가 돈다.
const path = require('node:path')

module.exports = {
  // 워커는 끝난 테스트 파일의 vm 컨텍스트를 놓아주지 않아 힙이 파일마다 는다. 한도가 없으면 전체 실행 끝에 워커가
  // 제때 끝나지 못해 강제 종료된다. 파일을 끝낸 워커의 힙이 이 값을 넘으면 다음 파일 전에 새 워커로 바꾼다.
  // 실행 전체에 걸리는 설정이라 project 가 아니라 여기 둔다.
  workerIdleMemoryLimit: '512MB',
  projects: [
    '<rootDir>/apps/mobile',
    '<rootDir>/apps/web',
    '<rootDir>/packages/core',
    {
      displayName: 'repo',
      rootDir: __dirname,
      // 루트를 통째로 훑으면 apps/ 와 node_modules 까지 읽는다. 테스트가 있는 세 곳만 훑는다.
      roots: ['<rootDir>/__tests__', '<rootDir>/scripts', '<rootDir>/ota'],
      testMatch: ['**/*.test.[jt]s?(x)', '**/*.spec.[jt]s?(x)', '**/*.test.mjs'],
      testEnvironment: 'node',
      // 루트에는 babel 설정이 없어 앱의 것을 쓴다. 옮기기 전에도 이 테스트들은 그 설정으로 돌았다.
      transform: {
        '\\.(m?[jt]sx?)$': ['babel-jest', { configFile: path.join(__dirname, 'apps/mobile/babel.config.js') }],
      },
    },
  ],
}
