/** wa-sqlite 가 타입을 내지 않는 OPFS VFS. 워커가 쓰는 생성 함수만 적는다 */
declare module '@journeyapps/wa-sqlite/src/examples/OPFSCoopSyncVFS.js' {
  export class OPFSCoopSyncVFS {
    static create(name: string, module: unknown): Promise<SQLiteVFS>
  }
}
