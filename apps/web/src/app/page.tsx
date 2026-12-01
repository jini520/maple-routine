import { SqliteCheckPanel } from './sqlite-check-panel'

/** 시험 빌드의 첫 화면. 비로그인 홈이 이 자리를 차지한다 */
export default function HomePage() {
  return (
    <main>
      <h1>메이플 루틴</h1>
      <p>웹 시험 빌드</p>
      <SqliteCheckPanel />
    </main>
  )
}
