export type DatabaseRow = Record<string, unknown>;

export function isDatabaseRow(value: unknown): value is DatabaseRow {
  return typeof value === "object" && value !== null;
}

export function dbText(row: DatabaseRow, key: string): string {
  const value = row[key];
  return typeof value === "string" ? value : "";
}

export function dbOptionalText(
  row: DatabaseRow,
  key: string
): string | undefined {
  const value = row[key];
  return typeof value === "string" ? value : undefined;
}

export function dbNumber(
  row: DatabaseRow,
  key: string
): number | undefined {
  const value = row[key];
  return typeof value === "number" ? value : undefined;
}

export function dbBoolean(row: DatabaseRow, key: string): boolean {
  return row[key] === true;
}

export function dbArray<T>(
  row: DatabaseRow,
  key: string,
  predicate: (value: unknown) => value is T
): readonly T[] {
  const value = row[key];
  return Array.isArray(value) ? value.filter(predicate) : [];
}
