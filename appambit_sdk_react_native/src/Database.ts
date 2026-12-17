import NativeAppambitDatabase from './NativeAppambitDatabase';

export type DbResult = {
  columns: string[];
  rows: any[][];
  rowsRead: number;
  rowsWritten: number;
  error?: string;
};

export type DbWriteResult = Pick<DbResult, 'rowsRead' | 'rowsWritten'>;

export type DbOperator =
  | '='
  | '!='
  | '<>'
  | '>'
  | '>='
  | '<'
  | '<='
  | 'LIKE'
  | 'NOT LIKE'
  | 'IS'
  | 'IS NOT';

export type DbRow = Record<string, any>;

export type DbStatementInput = {
  sql: string;
  params?: any[];
};

const ALLOWED_DB_OPERATORS = new Set([
  '=',
  '!=',
  '<>',
  '>',
  '>=',
  '<',
  '<=',
  'LIKE',
  'NOT LIKE',
  'IS',
  'IS NOT',
]);

function quoteDbIdentifier(name: string): string {
  return '"' + name.replace(/"/g, '""') + '"';
}

export class DbQueryBuilder {
  private _table: string;
  private _selectedColumns: string[] = [];
  private _whereConditions: string[] = [];
  private _whereParams: any[] = [];
  private _orderByColumn?: string;
  private _orderByDesc = false;
  private _limitValue = -1;
  private _offsetValue = -1;

  constructor(table: string) {
    this._table = table;
  }

  select(...columns: string[]): this {
    for (const col of columns) {
      if (col !== '*' && !this._selectedColumns.includes(col)) {
        this._selectedColumns.push(col);
      }
    }
    return this;
  }

  where(column: string, value: any): this;
  where(column: string, op: DbOperator, value: any): this;
  where(column: string, valueOrOp: any, value?: any): this {
    // Pick the overload by argument count, not by `value === undefined`: an optional
    // variable passed as the third argument must not turn the operator into the value.
    if (arguments.length < 3) {
      return this._addWhere(column, '=', valueOrOp);
    }
    const op = String(valueOrOp).toUpperCase();
    if (!ALLOWED_DB_OPERATORS.has(op))
      throw new Error('DB operator not allowed: ' + op);
    if (value === undefined) {
      throw new Error(
        `DB where("${column}", "${op}", value): value is undefined`
      );
    }
    return this._addWhere(column, op, value);
  }

  private _addWhere(column: string, op: string, value: any): this {
    if (value === undefined) {
      throw new Error(`DB where("${column}", value): value is undefined`);
    }
    // In SQL `col = NULL` is never true: null equality has to be written as IS NULL.
    if (value === null && (op === '=' || op === 'IS')) {
      this._whereConditions.push(quoteDbIdentifier(column) + ' IS NULL');
      return this;
    }
    if (value === null && (op === '!=' || op === '<>' || op === 'IS NOT')) {
      this._whereConditions.push(quoteDbIdentifier(column) + ' IS NOT NULL');
      return this;
    }
    this._whereConditions.push(quoteDbIdentifier(column) + ' ' + op + ' ?');
    this._whereParams.push(value);
    return this;
  }

  whereIn(column: string, values: any[]): this {
    if (values.length === 0) {
      this._whereConditions.push('1 = 0');
      return this;
    }
    const placeholders = values.map(() => '?').join(', ');
    this._whereConditions.push(
      quoteDbIdentifier(column) + ' IN (' + placeholders + ')'
    );
    this._whereParams.push(...values);
    return this;
  }

  orderBy(column: string): this {
    this._orderByColumn = column;
    this._orderByDesc = false;
    return this;
  }

  orderByDesc(column: string): this {
    this._orderByColumn = column;
    this._orderByDesc = true;
    return this;
  }

  limit(n: number): this {
    if (!Number.isInteger(n) || n < 0) {
      throw new Error('DB limit must be a non-negative integer: ' + n);
    }
    this._limitValue = n;
    return this;
  }

  offset(n: number): this {
    if (!Number.isInteger(n) || n < 0) {
      throw new Error('DB offset must be a non-negative integer: ' + n);
    }
    this._offsetValue = n;
    return this;
  }

  private _buildSelectSql(overrideLimit = -1): string {
    let sql = 'SELECT ';
    sql +=
      this._selectedColumns.length === 0
        ? '*'
        : this._selectedColumns.map(quoteDbIdentifier).join(', ');
    sql += ' FROM ' + quoteDbIdentifier(this._table);
    if (this._whereConditions.length > 0) {
      sql += ' WHERE ' + this._whereConditions.join(' AND ');
    }
    if (this._orderByColumn) {
      sql += ' ORDER BY ' + quoteDbIdentifier(this._orderByColumn);
      if (this._orderByDesc) sql += ' DESC';
    }
    const effectiveLimit = overrideLimit > 0 ? overrideLimit : this._limitValue;
    // SQLite only accepts OFFSET after a LIMIT; LIMIT -1 means "no limit".
    if (effectiveLimit > 0) sql += ' LIMIT ' + effectiveLimit;
    else if (this._offsetValue > 0) sql += ' LIMIT -1';
    if (this._offsetValue > 0) sql += ' OFFSET ' + this._offsetValue;
    return sql;
  }

  private _extractRows(result: any): DbRow[] {
    const cols: string[] = result.columns ?? [];
    const rows: any[][] = result.rows ?? [];
    return rows.map((row) => {
      const obj: DbRow = {};
      cols.forEach((col, i) => {
        obj[col] = row[i] ?? null;
      });
      return obj;
    });
  }

  async get(): Promise<DbRow[]> {
    const result = await NativeAppambitDatabase.execute(
      this._buildSelectSql(),
      this._whereParams
    );
    if ((result as any).error) throw new Error((result as any).error);
    return this._extractRows(result);
  }

  async first(): Promise<DbRow | null> {
    const result = await NativeAppambitDatabase.execute(
      this._buildSelectSql(1),
      this._whereParams
    );
    if ((result as any).error) throw new Error((result as any).error);
    const rows = this._extractRows(result);
    return rows.length > 0 ? rows[0]! : null;
  }

  async count(): Promise<number> {
    let sql = 'SELECT COUNT(*) FROM ' + quoteDbIdentifier(this._table);
    if (this._whereConditions.length > 0) {
      sql += ' WHERE ' + this._whereConditions.join(' AND ');
    }
    const result = await NativeAppambitDatabase.execute(sql, this._whereParams);
    if ((result as any).error) throw new Error((result as any).error);
    const rows: any[][] = (result as any).rows ?? [];
    const val = rows[0]?.[0];
    return typeof val === 'number' ? val : parseInt(String(val), 10) || 0;
  }

  async insert(data: Record<string, any>): Promise<DbWriteResult> {
    const cols = Object.keys(data);
    const vals = cols.map((c) => data[c]);
    const colList = cols.map(quoteDbIdentifier).join(', ');
    const placeholders = cols.map(() => '?').join(', ');
    const sql = `INSERT INTO ${quoteDbIdentifier(this._table)} (${colList}) VALUES (${placeholders})`;
    const result = await NativeAppambitDatabase.execute(sql, vals);
    if ((result as any).error) throw new Error((result as any).error);
    return result as DbWriteResult;
  }

  async update(data: Record<string, any>): Promise<DbWriteResult> {
    if (this._whereConditions.length === 0) {
      throw new Error(
        'update() without WHERE would affect all rows. Use AppAmbitDatabase.execute() for intentional full-table updates.'
      );
    }
    const cols = Object.keys(data);
    const setClause = cols.map((c) => `${quoteDbIdentifier(c)} = ?`).join(', ');
    const params = [...cols.map((c) => data[c]), ...this._whereParams];
    const sql = `UPDATE ${quoteDbIdentifier(this._table)} SET ${setClause} WHERE ${this._whereConditions.join(' AND ')}`;
    const result = await NativeAppambitDatabase.execute(sql, params);
    if ((result as any).error) throw new Error((result as any).error);
    return result as DbWriteResult;
  }

  async delete(): Promise<DbWriteResult> {
    if (this._whereConditions.length === 0) {
      throw new Error(
        'delete() without WHERE would delete all rows. Use AppAmbitDatabase.execute() for intentional full-table deletes.'
      );
    }
    const sql = `DELETE FROM ${quoteDbIdentifier(this._table)} WHERE ${this._whereConditions.join(' AND ')}`;
    const result = await NativeAppambitDatabase.execute(sql, this._whereParams);
    if ((result as any).error) throw new Error((result as any).error);
    return result as DbWriteResult;
  }
}

class Database {
  async execute(sql: string, params?: any[]): Promise<DbResult> {
    return NativeAppambitDatabase.execute(
      sql,
      params ?? []
    ) as Promise<DbResult>;
  }

  async batch(statements: DbStatementInput[]): Promise<DbResult[]> {
    return NativeAppambitDatabase.batch(statements, false) as Promise<
      DbResult[]
    >;
  }

  async batchInTransaction(
    statements: DbStatementInput[]
  ): Promise<DbResult[]> {
    return NativeAppambitDatabase.batch(statements, true) as Promise<
      DbResult[]
    >;
  }

  from(table: string): DbQueryBuilder {
    return new DbQueryBuilder(table);
  }

  statement(sql: string, params?: any[]): DbStatementInput {
    return params !== undefined ? { sql, params } : { sql };
  }
}

export const AppAmbitDatabase = new Database();

export function db(): Database {
  return AppAmbitDatabase;
}
