export type SqlValue = string | number | null;

/** The part of SQLite the contexts use. A Durable Object's `storage.sql` fits it. */
export interface Sql { exec(query: string, ...values: SqlValue[]): Iterable<Record<string, unknown>> }

export const rows = <T>(sql: Sql, query: string, ...values: SqlValue[]) => [...sql.exec(query, ...values)] as T[];
