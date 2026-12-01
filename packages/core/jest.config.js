// core 의 jest 설정. 저장소 루트의 `jest.config.js` 가 이 파일을 project 하나로 읽는다.
//
// core 의 테스트는 아직 앱과 같은 환경(jest-expo 프리셋 · 앱의 setup)으로 돈다. 몇 테스트가 RN 으로 훅을 그리고 앱의 그림 목록 ·
// 테스트 도우미를 써서, 옮기기만 하는 지금은 환경을 바꾸지 않았다. core 를 웹에서 돌릴 때 앱에 기대지 않게 바꾼다.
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
