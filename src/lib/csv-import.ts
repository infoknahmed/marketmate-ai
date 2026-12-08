// CSV import for campaign results. Pure, line-numbered validation with clear
// messages. Invalid rows are rejected; valid rows are returned for import.

import type { ResultRow } from "@/lib/analytics";

export type CsvRowError = { line: number; message: string };
export type CsvParseResult = { rows: ResultRow[]; errors: CsvRowError[] };

export const RESULTS_HEADER =
  "date,channel,spend,impressions,clicks,orders,revenue";

const REQUIRED = [
  "date",
  "channel",
  "spend",
  "impressions",
  "clicks",
  "orders",
  "revenue",
] as const;

const MAX_ROWS = 2000;
const MAX_ERRORS = 50;

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (ch === '"') {
        quoted = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ",") {
      out.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  out.push(current);
  return out.map((c) => c.trim());
}

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return false;
  return date.toISOString().slice(0, 10) === value;
}

function numberCell(
  raw: string,
  label: string,
  line: number,
  errors: CsvRowError[],
  options: { integer?: boolean } = {}
): number | null {
  if (raw === "" || raw === undefined) {
    errors.push({ line, message: `${label} is required.` });
    return null;
  }
  const n = Number(raw.replace(/[₹,\s]/g, ""));
  if (!Number.isFinite(n)) {
    errors.push({ line, message: `${label} must be a number, got "${raw}".` });
    return null;
  }
  if (n < 0) {
    errors.push({ line, message: `${label} cannot be negative.` });
    return null;
  }
  if (options.integer && !Number.isInteger(n)) {
    errors.push({ line, message: `${label} must be a whole number.` });
    return null;
  }
  return n;
}

export function parseResultsCsv(text: string): CsvParseResult {
  const rows: ResultRow[] = [];
  const errors: CsvRowError[] = [];
  const raw = String(text ?? "").replace(/^\uFEFF/, "");
  if (!raw.trim()) {
    return { rows, errors: [{ line: 0, message: "Paste CSV text with a header row." }] };
  }
  if (raw.length > 1_000_000) {
    return {
      rows,
      errors: [{ line: 0, message: "CSV is larger than 1 MB. Split the file first." }],
    };
  }

  const lines = raw.split(/\r?\n/);
  let headerIndex = 0;
  while (headerIndex < lines.length && !lines[headerIndex].trim()) headerIndex += 1;
  if (headerIndex >= lines.length) {
    return { rows, errors: [{ line: 0, message: "CSV has no header row." }] };
  }

  const header = splitCsvLine(lines[headerIndex]).map((h) => h.toLowerCase().replace(/\s+/g, "_"));
  const index: Partial<Record<(typeof REQUIRED)[number], number>> = {};
  for (const column of REQUIRED) {
    const at = header.indexOf(column);
    if (at === -1) {
      errors.push({
        line: headerIndex + 1,
        message: `Missing column "${column}". Required header: ${RESULTS_HEADER}`,
      });
    } else {
      index[column] = at;
    }
  }
  if (errors.length > 0) return { rows, errors };

  const seen = new Set<string>();
  let imported = 0;

  for (let i = headerIndex + 1; i < lines.length; i += 1) {
    const lineNumber = i + 1;
    const line = lines[i];
    if (!line.trim()) continue;
    if (imported >= MAX_ROWS) {
      errors.push({
        line: lineNumber,
        message: `Stopped at ${MAX_ROWS} rows. Import the file in smaller batches.`,
      });
      break;
    }

    const cells = splitCsvLine(line);
    const lineErrorsStart = errors.length;

    const date = cells[index.date as number] ?? "";
    const channel = (cells[index.channel as number] ?? "").trim();

    if (!validDate(date)) {
      errors.push({
        line: lineNumber,
        message: `date must be YYYY-MM-DD, got "${date}".`,
      });
    }
    if (!channel) {
      errors.push({ line: lineNumber, message: "channel is required." });
    } else if (channel.length > 60) {
      errors.push({ line: lineNumber, message: "channel must be 60 characters or fewer." });
    }

    const spend = numberCell(cells[index.spend as number] ?? "", "spend", lineNumber, errors);
    const impressions = numberCell(
      cells[index.impressions as number] ?? "",
      "impressions",
      lineNumber,
      errors,
      { integer: true }
    );
    const clicks = numberCell(
      cells[index.clicks as number] ?? "",
      "clicks",
      lineNumber,
      errors,
      { integer: true }
    );
    const orders = numberCell(
      cells[index.orders as number] ?? "",
      "orders",
      lineNumber,
      errors,
      { integer: true }
    );
    const revenue = numberCell(cells[index.revenue as number] ?? "", "revenue", lineNumber, errors);

    if (clicks !== null && impressions !== null && clicks > impressions) {
      errors.push({ line: lineNumber, message: "clicks cannot exceed impressions." });
    }
    if (orders !== null && clicks !== null && orders > clicks) {
      errors.push({ line: lineNumber, message: "orders cannot exceed clicks." });
    }

    if (errors.length > lineErrorsStart) continue;
    if (
      spend === null ||
      impressions === null ||
      clicks === null ||
      orders === null ||
      revenue === null
    ) {
      continue;
    }

    const base = `csv-${lineNumber}-${channel
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .slice(0, 24)}`;
    let id = base;
    let suffix = 2;
    while (seen.has(id)) {
      id = `${base}-${suffix}`;
      suffix += 1;
    }
    seen.add(id);

    rows.push({
      id,
      date,
      channel,
      spend,
      impressions,
      clicks,
      orders,
      revenue,
    });
    imported += 1;
  }

  if (rows.length === 0 && errors.length === 0) {
    errors.push({ line: 0, message: "No data rows found below the header." });
  }

  return { rows, errors: errors.slice(0, MAX_ERRORS) };
}
