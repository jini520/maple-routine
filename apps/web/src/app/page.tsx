import { SqliteCheckPanel } from './sqlite-check-panel'

/** 비로그인 홈. 본문은 비로그인 홈을 만들 때 채우고, 그때까지는 브라우저 SQLite 를 재는 칸만 둔다 */
export default function HomePage() {
  return <SqliteCheckPanel />
}
