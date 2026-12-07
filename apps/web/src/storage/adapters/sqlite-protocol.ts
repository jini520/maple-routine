/** SQLite 에 묶는 값. core 의 저장소가 넘기는 것은 문자열 · 숫자 · `null` 뿐이다 */
export type SqliteValue = string | number | null

/** 탭이 SQLite 워커에 보내는 요청. 응답은 같은 `id` 로 돌아온다 */
export type SqliteRequest =
  | { id: number; type: 'open'; file: string }
  | { id: number; type: 'execute'; sql: string }
  | { id: number; type: 'query'; sql: string; values: SqliteValue[] }
  | { id: number; type: 'close' }

/** 워커의 응답. 실패하면 SQLite 의 메시지를 그대로 싣는다 */
export type SqliteResponse =
  | { id: number; ok: true; rows: Record<string, unknown>[] }
  | { id: number; ok: false; message: string }
