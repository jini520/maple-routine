// 웹의 jest 설정. 저장소 루트의 `jest.config.js` 가 이 파일을 project 하나로 읽는다.
//
// `next/jest` 가 Next 와 같은 SWC 변환과 `next.config.ts` 를 쓰게 한다. 웹 코드를 빌드와 다른 변환으로 시험하지 않으려는 것이다.
const nextJest = require('next/jest')

module.exports = nextJest({ dir: __dirname })({
  displayName: 'web',
  rootDir: __dirname,
  roots: ['<rootDir>/src'],
  testEnvironment: 'node',
})
