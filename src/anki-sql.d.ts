declare module 'sql.js/dist/sql-wasm-browser.js' {
  export interface AnkiDatabase {
    exec(sql: string): { columns: string[]; values: unknown[][] }[]
    run(sql: string, params?: Array<string | number | null>): AnkiDatabase
    export(): Uint8Array
    close(): void
  }
  export interface AnkiSql {
    Database: new (data?: ArrayLike<number> | null) => AnkiDatabase
  }
  export default function initSqlJs(config?: {
    locateFile?: (file: string) => string
    wasmBinary?: ArrayBuffer | Uint8Array
  }): Promise<AnkiSql>
}

declare module 'sql.js/dist/sql-wasm.js' {
  export default function initSqlJs(config?: {
    locateFile?: (file: string) => string
    wasmBinary?: ArrayBuffer | Uint8Array
  }): Promise<import('sql.js/dist/sql-wasm-browser.js').AnkiSql>
}

declare module 'sql.js/dist/sql-wasm-browser.wasm?url' {
  const url: string
  export default url
}
