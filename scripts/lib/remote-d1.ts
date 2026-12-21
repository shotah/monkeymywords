/**
 * Minimal D1Database over the Cloudflare REST API (`POST .../d1/database/{id}/query`).
 * Used by CI seeding; same API surface as `npx cf d1 query`.
 */

type D1Meta = {
  changes?: number;
  last_row_id?: number | null;
  duration?: number;
  rows_read?: number;
  rows_written?: number;
};

type D1QueryResult<T = Record<string, unknown>> = {
  results: T[];
  success: boolean;
  meta: D1Meta;
};

type D1ApiResultChunk = {
  results?: Record<string, unknown>[];
  meta?: D1Meta;
  success?: boolean;
  error?: string;
};

type D1ApiResponse = {
  success: boolean;
  errors?: { message: string }[];
  result?: D1ApiResultChunk[];
};

export type RemoteD1Config = {
  accountId: string;
  databaseId: string;
  apiToken: string;
};

function serializeParam(value: unknown): string | number | boolean | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "bigint") return value.toString();
  return JSON.stringify(value) ?? "null";
}

class RemoteD1PreparedStatement {
  constructor(
    private readonly client: RemoteD1Database,
    readonly sql: string,
    readonly params: unknown[] = [],
  ) {}

  bind(...values: unknown[]): RemoteD1PreparedStatement {
    return new RemoteD1PreparedStatement(this.client, this.sql, values);
  }

  async all<T = Record<string, unknown>>(): Promise<D1QueryResult<T>> {
    return this.client.runQuery<T>(this.sql, this.params);
  }

  async run<T = Record<string, unknown>>(): Promise<D1QueryResult<T>> {
    return this.all<T>();
  }

  async first<T = Record<string, unknown>>(colName?: string): Promise<T | null> {
    const { results } = await this.all<T>();
    const row = results[0];
    if (!row) return null;
    if (colName && row && typeof row === "object" && colName in row) {
      return (row as Record<string, unknown>)[colName] as T;
    }
    return row;
  }

  async raw<T = unknown[]>(): Promise<T[]> {
    const { results } = await this.all<Record<string, unknown>>();
    return results.map((row) => Object.keys(row).map((key) => row[key])) as T[];
  }
}

export class RemoteD1Database {
  readonly prepare = (sql: string) => new RemoteD1PreparedStatement(this, sql);

  async batch<T = unknown>(statements: RemoteD1PreparedStatement[]): Promise<D1QueryResult<T>[]> {
    if (statements.length === 0) return [];
    const body = {
      batch: statements.map((stmt) => ({
        sql: stmt.sql,
        params: stmt.params.map(serializeParam),
      })),
    };
    return this.postQuery(body, true) as Promise<D1QueryResult<T>[]>;
  }

  async exec(query: string): Promise<{ count: number; duration: number }> {
    const chunks = await this.postQuery({ sql: query }, true);
    const count = chunks.reduce((sum, chunk) => sum + (chunk.meta?.changes ?? 0), 0);
    const duration = chunks.reduce((sum, chunk) => sum + (chunk.meta?.duration ?? 0), 0);
    return { count, duration };
  }

  constructor(private readonly config: RemoteD1Config) {}

  async runQuery<T = Record<string, unknown>>(
    sql: string,
    params: unknown[],
  ): Promise<D1QueryResult<T>> {
    const body = { sql, params: params.map(serializeParam) };
    const [chunk] = await this.postQuery(body, false);
    return {
      results: (chunk?.results ?? []) as T[],
      success: chunk?.success !== false,
      meta: chunk?.meta ?? {},
    };
  }

  private async postQuery(
    body: { sql?: string; params?: unknown[]; batch?: { sql: string; params?: unknown[] }[] },
    expectMany: boolean,
  ): Promise<D1QueryResult[]> {
    const url = `https://api.cloudflare.com/client/v4/accounts/${this.config.accountId}/d1/database/${this.config.databaseId}/query`;
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.config.apiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const text = await response.text();
    let json: D1ApiResponse;
    try {
      json = JSON.parse(text) as D1ApiResponse;
    } catch {
      throw new Error(`D1 query failed: invalid JSON (HTTP ${response.status})`);
    }

    if (!response.ok || !json.success) {
      const msg =
        json.errors?.map((e) => e.message).join("; ") ||
        text.slice(0, 500) ||
        `HTTP ${response.status}`;
      throw new Error(`D1 query failed: ${msg}`);
    }

    const chunks = json.result ?? [];
    for (const chunk of chunks) {
      if (chunk.success === false || chunk.error) {
        throw new Error(`D1 query failed: ${chunk.error ?? "unknown error"}`);
      }
    }

    if (!expectMany && chunks.length === 0) {
      return [{ results: [], success: true, meta: {} }];
    }

    return chunks.map((chunk) => ({
      results: chunk.results ?? [],
      success: chunk.success !== false,
      meta: chunk.meta ?? {},
    }));
  }
}

export function createRemoteD1(config: RemoteD1Config): RemoteD1Database {
  return new RemoteD1Database(config);
}
