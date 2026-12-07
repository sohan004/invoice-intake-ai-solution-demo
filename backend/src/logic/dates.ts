const ERA_BASE_YEAR: Record<string, number> = {
  令和: 2018,
  R: 2018,
  平成: 1988,
  H: 1988,
  昭和: 1925,
  S: 1925,
};

const GREGORIAN =
  /^(\d{4})(?:\s*[-/.年]\s*|\s+)(\d{1,2})(?:\s*[-/.月]\s*|\s+)(\d{1,2})\s*日?$/;
const ERA =
  /^(令和|平成|昭和|[RHS])\s*(\d{1,2}|元)\s*(?:[-/.]|年)\s*(\d{1,2})\s*(?:[-/.]|月)\s*(\d{1,2})\s*日?$/i;

function toIso(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  const valid =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
  if (!valid) {
    return null;
  }
  return [
    String(year).padStart(4, '0'),
    String(month).padStart(2, '0'),
    String(day).padStart(2, '0'),
  ].join('-');
}

export function parseDate(text: string | null | undefined): string | null {
  if (!text) {
    return null;
  }
  const value = text
    .normalize('NFKC')
    .replace(/\([^)]*\)/g, '')
    .trim();

  const gregorian = GREGORIAN.exec(value);
  if (gregorian) {
    return toIso(
      Number(gregorian[1]),
      Number(gregorian[2]),
      Number(gregorian[3]),
    );
  }

  const era = ERA.exec(value);
  if (era) {
    const key = /^[a-z]$/i.test(era[1]) ? era[1].toUpperCase() : era[1];
    const eraYear = era[2] === '元' ? 1 : Number(era[2]);
    return toIso(ERA_BASE_YEAR[key] + eraYear, Number(era[3]), Number(era[4]));
  }

  return null;
}

export function isIsoDate(value: string | null | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [year, month, day] = value.split('-').map(Number);
  return toIso(year, month, day) === value;
}
