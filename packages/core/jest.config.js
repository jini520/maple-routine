// core 의 jest 설정. 저장소 루트의 `jest.config.js` 가 이 파일을 project 하나로 읽는다.
//
// core 의 테스트는 앱과 같은 환경(jest-expo 프리셋 · 앱의 setup)으로 돈다. 몇 테스트가 RN 으로 훅을 그리고 앱의 그림 목록 ·
// 테스트 도우미를 쓰기 때문이다. 앱의 설정을 그대로 가져와 `rootDir` · `roots` 를 core 로 바꾸고, 앱 설정에서 `<rootDir>` 기준으로
// 적힌 파일(해석기 · 전역 setup · setup)은 앱 폴더의 경로로 다시 적는다.
const path = require('node:path')

const app = require('../../apps/mobile/jest.config.js')

const APP = path.join(__dirname, '../../apps/mobile')

module.exports = {
  ...app,
  displayName: 'core',
  rootDir: __dirname,
  roots: ['<rootDir>'],
  resolver: path.join(APP, 'jest.resolver.js'),
  globalSetup: path.join(APP, 'jest.global-setup.js'),
  setupFilesAfterEnv: [path.join(APP, 'jest.setup.js')],
}
