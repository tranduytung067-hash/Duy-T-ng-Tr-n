/**
 * Helper to calculate the Sales Cycle (Chu kỳ bán hàng) and derived working days / time progress.
 *
 * Default cycle rules (fallback when Supervisor hasn't customized):
 * - If date is >= 20: cycle starts on the 20th of current month, ends on the 19th of next month.
 * - If date is < 20: cycle starts on the 20th of previous month, ends on the 19th of current month.
 */
export interface SalesCycle {
  startDate: string;
  endDate: string;
  cycleName: string;
}

export interface CycleMetrics {
  startDate: string;
  endDate: string;
  totalDays: number;
  currentDayNum: number;
  totalWorkDays: number;
  elapsedWorkDays: number;
  remainingWorkDays: number;
  percentage: number;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Parses YYYY-MM-DD strictly in local time (midnight) to prevent UTC timezone day shifts.
 */
export function parseLocalDate(dateStr: string): Date | null {
  if (!dateStr || !ISO_DATE_RE.test(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map((n) => parseInt(n, 10));
  if (!y || !m || !d) return null;
  const dt = new Date(y, m - 1, d, 0, 0, 0, 0);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) {
    return null;
  }
  return dt;
}

export function isValidIsoDateRange(startDateStr?: string | null, endDateStr?: string | null): boolean {
  if (!startDateStr || !endDateStr) return false;
  const start = parseLocalDate(startDateStr);
  const end = parseLocalDate(endDateStr);
  if (!start || !end) return false;
  return start.getTime() <= end.getTime();
}

export function toIsoDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getSalesCycleDates(dateInput: Date = new Date()): SalesCycle {
  const year = dateInput.getFullYear();
  const month = dateInput.getMonth(); // 0 - 11
  const date = dateInput.getDate();

  let startYear = year;
  let startMonth = month;
  let endYear = year;
  let endMonth = month;

  if (date >= 20) {
    startYear = year;
    startMonth = month;
    if (month === 11) {
      endYear = year + 1;
      endMonth = 0;
    } else {
      endYear = year;
      endMonth = month + 1;
    }
  } else {
    if (month === 0) {
      startYear = year - 1;
      startMonth = 11;
    } else {
      startYear = year;
      startMonth = month - 1;
    }
    endYear = year;
    endMonth = month;
  }

  const sMonthStr = String(startMonth + 1).padStart(2, '0');
  const eMonthStr = String(endMonth + 1).padStart(2, '0');

  const startDate = `${startYear}-${sMonthStr}-20`;
  const endDate = `${endYear}-${eMonthStr}-19`;

  const cycleNum = ((startMonth + 1) % 12) + 1;
  const cycleName = `Chu kỳ ${cycleNum}`;

  return { startDate, endDate, cycleName };
}

/**
 * Returns the calendar month range [firstDay, lastDay] for the given date.
 */
export function getCalendarMonthCycleDates(dateInput: Date = new Date()): { startDate: string; endDate: string } {
  const year = dateInput.getFullYear();
  const month = dateInput.getMonth();
  const start = new Date(year, month, 1);
  const end = new Date(year, month + 1, 0);
  return {
    startDate: toIsoDateString(start),
    endDate: toIsoDateString(end),
  };
}

/**
 * Calculates calendar days, working days (excluding Sundays), remaining working days,
 * and elapsed time percentage for any start/end date range.
 */
export function getCycleMetrics(
  startDateStr?: string,
  endDateStr?: string,
  refDate: Date = new Date()
): CycleMetrics {
  const defaults = getSalesCycleDates(refDate);
  const effectiveStartStr = isValidIsoDateRange(startDateStr, endDateStr) ? startDateStr! : defaults.startDate;
  const effectiveEndStr = isValidIsoDateRange(startDateStr, endDateStr) ? endDateStr! : defaults.endDate;

  const start = parseLocalDate(effectiveStartStr)!;
  const end = parseLocalDate(effectiveEndStr)!;
  const today = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate(), 0, 0, 0, 0);

  const totalDays = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;

  let currentDayNum = 0;
  if (today < start) {
    currentDayNum = 0;
  } else if (today > end) {
    currentDayNum = totalDays;
  } else {
    currentDayNum = Math.round((today.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  }

  // Count working days (Mon–Sat, excluding Sunday getDay() === 0)
  let totalWorkDays = 0;
  let elapsedWorkDays = 0;
  let remainingWorkDays = 0;

  const cursor = new Date(start);
  while (cursor <= end) {
    const isWorkingDay = cursor.getDay() !== 0;
    if (isWorkingDay) {
      totalWorkDays++;
      if (cursor <= today) {
        elapsedWorkDays++;
      }
      if (cursor >= today) {
        remainingWorkDays++;
      }
    }
    cursor.setDate(cursor.getDate() + 1);
  }

  const percentage = totalDays > 0 ? Math.min(100, Math.max(0, Math.round((currentDayNum / totalDays) * 100))) : 0;

  return {
    startDate: effectiveStartStr,
    endDate: effectiveEndStr,
    totalDays,
    currentDayNum,
    totalWorkDays: Math.max(1, totalWorkDays),
    elapsedWorkDays,
    remainingWorkDays: today > end ? 0 : Math.max(1, remainingWorkDays),
    percentage,
  };
}

/**
 * Returns the cycle name for a given start (and optional end) date.
 */
export function getCycleNameFromStartDate(startDateStr: string, endDateStr?: string): string {
  if (!startDateStr) return 'Chu kỳ không xác định';
  try {
    const start = parseLocalDate(startDateStr);
    if (!start) return 'Chu kỳ không xác định';
    const day = start.getDate();
    const startMonth = start.getMonth(); // 0-11

    if (day >= 15) {
      if (endDateStr) {
        const end = parseLocalDate(endDateStr);
        if (end) {
          return `Chu kỳ ${end.getMonth() + 1}`;
        }
      }
      const cycleNum = ((startMonth + 1) % 12) + 1;
      return `Chu kỳ ${cycleNum}`;
    }

    return `Chu kỳ ${startMonth + 1}`;
  } catch {
    return 'Chu kỳ không xác định';
  }
}

/**
 * Formats a YYYY-MM-DD string into DD/MM/YYYY.
 */
export function formatDateToVN(dateStr: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dateStr;
}

export interface AttendanceCycleOption {
  value: string;     // "YYYY-M" (0-indexed month) matching attendance_history cycleId
  label: string;     // e.g. "Chu kỳ 12/2026"
  year: number;
  month: number;     // 0-indexed (0..11)
  startDate: string; // YYYY-MM-DD inclusive
  endDate: string;   // YYYY-MM-DD inclusive
}

/**
 * Shifts a local Date by `monthDelta` months while clamping the day of month
 * to the target month's last valid day (e.g., day 31 -> 30 in Nov, 28/29 in Feb).
 */
export function shiftDateByMonthsClamped(date: Date, monthDelta: number): Date {
  const targetMonthTotal = date.getFullYear() * 12 + date.getMonth() + monthDelta;
  const targetYear = Math.floor(targetMonthTotal / 12);
  const targetMonth = ((targetMonthTotal % 12) + 12) % 12;
  const maxDay = new Date(targetYear, targetMonth + 1, 0).getDate();
  const clampedDay = Math.min(date.getDate(), maxDay);
  return new Date(targetYear, targetMonth, clampedDay, 0, 0, 0, 0);
}

/**
 * Resolves the canonical cycle (year, 0-indexed month) for a configured [startDate, endDate] range.
 * Keeps the cross-month convention (e.g. 21/11/2026 – 20/12/2026 => 12/2026).
 */
export function getCycleAnchorYearMonth(
  startDateStr?: string | null,
  endDateStr?: string | null,
  refDate: Date = new Date()
): { year: number; month: number; startDate: string; endDate: string } {
  const defaults = getSalesCycleDates(refDate);
  const hasValidConfig = isValidIsoDateRange(startDateStr, endDateStr);
  const effectiveStart = hasValidConfig ? startDateStr! : defaults.startDate;
  const effectiveEnd = hasValidConfig ? endDateStr! : defaults.endDate;

  const start = parseLocalDate(effectiveStart)!;
  const end = parseLocalDate(effectiveEnd)!;

  if (start.getFullYear() === end.getFullYear() && start.getMonth() === end.getMonth()) {
    return {
      year: end.getFullYear(),
      month: end.getMonth(),
      startDate: effectiveStart,
      endDate: effectiveEnd,
    };
  }

  if (start.getDate() >= 15) {
    return {
      year: end.getFullYear(),
      month: end.getMonth(),
      startDate: effectiveStart,
      endDate: effectiveEnd,
    };
  }

  return {
    year: start.getFullYear(),
    month: start.getMonth(),
    startDate: effectiveStart,
    endDate: effectiveEnd,
  };
}

/**
 * Generates an inclusive array of local midnight Dates from startDateStr to endDateStr.
 */
export function generateCycleDates(startDateStr: string, endDateStr: string): Date[] {
  const start = parseLocalDate(startDateStr);
  const end = parseLocalDate(endDateStr);
  if (!start || !end || start.getTime() > end.getTime()) return [];

  const dates: Date[] = [];
  const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate(), 0, 0, 0, 0);
  while (cursor.getTime() <= end.getTime()) {
    dates.push(new Date(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return dates;
}

/**
 * Builds the 2 attendance cycle options (active configured cycle + 1 preceding cycle)
 * directly from Supervisor's configured cycle start/end dates.
 */
export function getAttendanceCycleOptions(
  configStartDate?: string | null,
  configEndDate?: string | null,
  refDate: Date = new Date()
): AttendanceCycleOption[] {
  const anchor = getCycleAnchorYearMonth(configStartDate, configEndDate, refDate);
  const baseStart = parseLocalDate(anchor.startDate)!;
  const baseEnd = parseLocalDate(anchor.endDate)!;

  const pad2 = (n: number) => (n < 10 ? `0${n}` : `${n}`);

  return [0, 1].map((idx) => {
    const startObj = idx === 0 ? baseStart : shiftDateByMonthsClamped(baseStart, -idx);
    const endCandidate = idx === 0 ? baseEnd : shiftDateByMonthsClamped(baseEnd, -idx);
    const endObj = endCandidate.getTime() < startObj.getTime() ? startObj : endCandidate;

    const targetMonthTotal = anchor.year * 12 + anchor.month - idx;
    const year = Math.floor(targetMonthTotal / 12);
    const month = ((targetMonthTotal % 12) + 12) % 12;

    return {
      value: `${year}-${month}`,
      label: `Chu kỳ ${pad2(month + 1)}/${year}`,
      year,
      month,
      startDate: toIsoDateString(startObj),
      endDate: toIsoDateString(endObj),
    };
  });
}

/**
 * Resolves the active AttendanceCycleOption, inclusive cycleDates, and Monday-first grid startOffset
 * for a selectedCycle value ("YYYY-M") based on Supervisor's configured cycle dates.
 */
export function resolveAttendanceCycleDates(
  selectedCycle?: string | null,
  configStartDate?: string | null,
  configEndDate?: string | null,
  refDate: Date = new Date()
): {
  options: AttendanceCycleOption[];
  option: AttendanceCycleOption;
  dates: Date[];
  startDateObj: Date;
  endDateObj: Date;
  startOffset: number;
  isCurrentCycle: boolean;
} {
  const options = getAttendanceCycleOptions(configStartDate, configEndDate, refDate);
  const currentOption = options[0];
  let matched = selectedCycle ? options.find((opt) => opt.value === selectedCycle) : undefined;

  if (!matched && selectedCycle) {
    const parts = selectedCycle.split('-');
    if (parts.length === 2) {
      const selY = parseInt(parts[0], 10);
      const selM = parseInt(parts[1], 10);
      if (!isNaN(selY) && !isNaN(selM) && selM >= 0 && selM <= 11) {
        const monthDelta = (selY * 12 + selM) - (currentOption.year * 12 + currentOption.month);
        const baseStart = parseLocalDate(currentOption.startDate)!;
        const baseEnd = parseLocalDate(currentOption.endDate)!;
        const shiftedStart = shiftDateByMonthsClamped(baseStart, monthDelta);
        const shiftedEndRaw = shiftDateByMonthsClamped(baseEnd, monthDelta);
        const shiftedEnd = shiftedEndRaw.getTime() < shiftedStart.getTime() ? shiftedStart : shiftedEndRaw;
        const pad2 = (n: number) => (n < 10 ? `0${n}` : `${n}`);
        matched = {
          value: `${selY}-${selM}`,
          label: `Chu kỳ ${pad2(selM + 1)}/${selY}`,
          year: selY,
          month: selM,
          startDate: toIsoDateString(shiftedStart),
          endDate: toIsoDateString(shiftedEnd),
        };
      }
    }
  }

  const option = matched || currentOption;
  const startDateObj = parseLocalDate(option.startDate)!;
  const endDateObj = parseLocalDate(option.endDate)!;
  const dates = generateCycleDates(option.startDate, option.endDate);
  const startOffset = (startDateObj.getDay() + 6) % 7; // Monday = 0 .. Sunday = 6
  const isCurrentCycle = option.value === currentOption.value;

  return {
    options,
    option,
    dates,
    startDateObj,
    endDateObj,
    startOffset,
    isCurrentCycle,
  };
}

function cleanAttendanceCellStr(val: unknown): string {
  if (val === null || val === undefined) return '';
  const s = String(val).trim();
  const lower = s.toLowerCase();
  if (!s || lower === 'null' || lower === 'undefined') return '';
  return s;
}

export function getExcelDayColumnLetter(day: number): string {
  if (day >= 1 && day <= 25) {
    return String.fromCharCode(65 + day); // 1 -> B .. 25 -> Z
  }
  if (day >= 26 && day <= 34) {
    return 'A' + String.fromCharCode(65 + (day - 26)); // 26 -> AA .. 31 -> AF
  }
  return '';
}

export interface ParsedExplicitDateKey {
  year?: number;
  month: number; // 1..12
  day: number;   // 1..31
}

/**
 * Parses an explicit month-qualified date key/header (e.g. "2026-12-21", "21/12", "Ngày 21/12", "21-12-2026").
 * Returns null for generic day-only keys like "21", "01", or "Ngày 21".
 */
export function parseExplicitDateKey(rawKey: string): ParsedExplicitDateKey | null {
  const key = (rawKey || '').trim();
  if (!key) return null;

  // 1. YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = key.match(/^(?:ng[aà]y\s+)?(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/i);
  if (isoMatch) {
    const year = parseInt(isoMatch[1], 10);
    const month = parseInt(isoMatch[2], 10);
    const day = parseInt(isoMatch[3], 10);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return { year, month, day };
    }
    return null;
  }

  // 2. DD/MM/YYYY or DD-MM-YYYY or DD/MM or DD-MM (optionally prefixed by "Ngày ")
  const dmMatch = key.match(/^(?:ng[aà]y\s+)?(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{4}))?$/i);
  if (dmMatch) {
    const day = parseInt(dmMatch[1], 10);
    const month = parseInt(dmMatch[2], 10);
    const year = dmMatch[3] ? parseInt(dmMatch[3], 10) : undefined;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return { year, month, day };
    }
  }

  return null;
}

/**
 * Parses a generic day-of-month-only header/key ("01", "21", "Ngày 21").
 */
export function parseGenericDayOnlyKey(rawKey: string): number | null {
  const key = (rawKey || '').trim();
  if (!key) return null;
  const m = key.match(/^(?:ng[aà]y\s+)?(\d{1,2})$/i);
  if (!m) return null;
  const day = parseInt(m[1], 10);
  return day >= 1 && day <= 31 ? day : null;
}

/**
 * Determines whether a generic un-prefixed day column (1..31) in a single-month/rolling sheet
 * belongs to `dateObj`'s calendar month within `cycleDates`.
 *
 * Guarantees each generic column `d` (e.g. "21".."30") maps to AT MOST ONE calendar month
 * in a cross-month cycle, preventing T11 columns (21..30/11) from leaking into T12 (21..30/12).
 */
export function isGenericDayAllowedForDate(dateObj: Date, cycleDates: Date[]): boolean {
  if (!cycleDates || cycleDates.length === 0) return true;

  const first = cycleDates[0];
  const last = cycleDates[cycleDates.length - 1];
  const startTotalMonth = first.getFullYear() * 12 + first.getMonth();
  const endTotalMonth = last.getFullYear() * 12 + last.getMonth();
  const targetTotalMonth = dateObj.getFullYear() * 12 + dateObj.getMonth();
  const day = dateObj.getDate();

  // Single-month cycle: every day 1..31 uniquely belongs to that single month
  if (startTotalMonth === endTotalMonth) {
    return targetTotalMonth === startTotalMonth;
  }

  // Multi-month cycle: assign each day number 1..31 to at most one month
  const startDay = first.getDate();
  const endDay = last.getDate();

  if (startDay >= 15) {
    // Rolling 21..20 / 20..30 cycle convention:
    // - When startDay === 20 and endDay >= 20 (e.g. 20/11 -> 30/12), col 01..20 belong to endMonth
    //   and col 21..31 belong to startMonth (matching the physical 21..20 sheet layout).
    // - When startDay >= 21, col 21..31 belong to startMonth and col 01..20 belong to endMonth.
    const splitDay =
      startDay === 20 && endDay < 20
        ? 20
        : startDay >= 20
          ? 21
          : startDay;

    if (day >= splitDay) {
      return targetTotalMonth === startTotalMonth;
    }
    return targetTotalMonth === endTotalMonth;
  }

  // Cycle starting early in startMonth (startDay < 15, e.g. 05/12 -> 04/01)
  if (day >= startDay) {
    return targetTotalMonth === startTotalMonth;
  }
  return targetTotalMonth === endTotalMonth;
}

/**
 * Resolves an attendance cell value for a specific calendar Date from a Google Sheet row.
 * 1) Always checks explicit month-qualified columns/keys first (e.g. "2026-12-21", "21/12").
 * 2) Falls back to generic "01".."31" / column letters ONLY when `isGenericDayAllowedForDate` allows it
 *    and the matched column header is not explicitly tagged for a different month.
 */
export function resolveSheetRowValueForDate(
  row: Record<string, any> | null | undefined,
  dateObj: Date,
  cycleDates: Date[],
  headerLabels: string[] = []
): string {
  if (!row) return '';

  const targetYear = dateObj.getFullYear();
  const targetMonth = dateObj.getMonth() + 1;
  const targetDay = dateObj.getDate();
  const paddedD = targetDay < 10 ? `0${targetDay}` : `${targetDay}`;
  const paddedM = targetMonth < 10 ? `0${targetMonth}` : `${targetMonth}`;

  // 1. Explicit month-qualified key lookup on row
  const explicitKeys = [
    `${targetYear}-${paddedM}-${paddedD}`,
    `${paddedD}/${paddedM}/${targetYear}`,
    `${targetDay}/${targetMonth}/${targetYear}`,
    `${paddedD}/${paddedM}`,
    `${targetDay}/${targetMonth}`,
    `${targetDay}/${paddedM}`,
    `${paddedD}/${targetMonth}`,
    `${paddedD}-${paddedM}`,
    `${targetDay}-${targetMonth}`,
    `Ngày ${paddedD}/${paddedM}`,
    `Ngày ${targetDay}/${targetMonth}`,
    `ngay ${paddedD}/${paddedM}`,
    `ngay ${targetDay}/${targetMonth}`,
  ];

  for (const k of explicitKeys) {
    if (row[k] !== undefined && row[k] !== null) {
      const cleaned = cleanAttendanceCellStr(row[k]);
      if (cleaned) return cleaned;
    }
  }

  for (const rawKey of Object.keys(row)) {
    if (rawKey.startsWith('_')) continue;
    const parsedKey = parseExplicitDateKey(rawKey);
    if (
      parsedKey &&
      parsedKey.month === targetMonth &&
      parsedKey.day === targetDay &&
      (!parsedKey.year || parsedKey.year === targetYear)
    ) {
      const cleaned = cleanAttendanceCellStr(row[rawKey]);
      if (cleaned) return cleaned;
    }
  }

  // 2. Explicit month-qualified headerLabels lookup (by colIdx -> Excel column letter)
  if (headerLabels.length > 0) {
    for (let colIdx = 0; colIdx < headerLabels.length; colIdx++) {
      const lbl = (headerLabels[colIdx] || '').trim();
      const parsedHeader = parseExplicitDateKey(lbl);
      if (
        parsedHeader &&
        parsedHeader.month === targetMonth &&
        parsedHeader.day === targetDay &&
        (!parsedHeader.year || parsedHeader.year === targetYear)
      ) {
        const colLetter = getExcelDayColumnLetter(colIdx);
        const val = (colLetter ? row[colLetter] : undefined) ?? row[lbl];
        const cleaned = cleanAttendanceCellStr(val);
        if (cleaned) return cleaned;
      }
    }
  }

  // 3. Generic day-of-month ("01".."31" / B..AF) fallback — ONLY if this calendar date owns that column
  if (!isGenericDayAllowedForDate(dateObj, cycleDates)) {
    return '';
  }

  if (headerLabels.length > 0) {
    for (let colIdx = 0; colIdx < headerLabels.length; colIdx++) {
      const lbl = (headerLabels[colIdx] || '').trim();
      const dayOnly = parseGenericDayOnlyKey(lbl);
      if (dayOnly === targetDay) {
        const colLetter = getExcelDayColumnLetter(colIdx);
        const val = (colLetter ? row[colLetter] : undefined) ?? row[lbl];
        const cleaned = cleanAttendanceCellStr(val);
        if (cleaned) return cleaned;
      }
    }
  }

  const genericKeys = [
    `${targetDay}`,
    paddedD,
    `Ngày ${targetDay}`,
    `Ngày ${paddedD}`,
    `ngay ${targetDay}`,
    `ngay ${paddedD}`,
  ];
  for (const k of genericKeys) {
    if (row[k] !== undefined && row[k] !== null) {
      const cleaned = cleanAttendanceCellStr(row[k]);
      if (cleaned) return cleaned;
    }
  }

  // 4. Excel column letter fallback (Day 1 -> B .. Day 31 -> AF), guarded against headers for a different explicit month
  const letter = getExcelDayColumnLetter(targetDay);
  if (letter) {
    const colHeaderLabel = headerLabels[targetDay] ? headerLabels[targetDay].trim() : '';
    const explicitColHeader = colHeaderLabel ? parseExplicitDateKey(colHeaderLabel) : null;
    const isDifferentExplicitDate =
      explicitColHeader &&
      (explicitColHeader.month !== targetMonth ||
        explicitColHeader.day !== targetDay ||
        (explicitColHeader.year !== undefined && explicitColHeader.year !== targetYear));

    if (!isDifferentExplicitDate) {
      for (const candidate of [letter, letter.toLowerCase()]) {
        if (row[candidate] !== undefined && row[candidate] !== null) {
          const cleaned = cleanAttendanceCellStr(row[candidate]);
          if (cleaned) return cleaned;
        }
      }
    }
  }

  return '';
}

/**
 * Builds a calendar-date-scoped attendance map from a Google Sheet row across `cycleDates`.
 * Never stores ambiguous bare day keys (`"21"`) that collide across months.
 */
export function buildCycleAttendanceMapFromSheetRow(
  row: Record<string, any> | null | undefined,
  cycleDates: Date[],
  headerLabels: string[] = []
): Record<string, string> {
  const attendance: Record<string, string> = {};
  if (!row || !cycleDates || cycleDates.length === 0) return attendance;

  cycleDates.forEach((dateObj) => {
    const d = dateObj.getDate();
    const year = dateObj.getFullYear();
    const month = dateObj.getMonth() + 1;
    const paddedD = d < 10 ? `0${d}` : `${d}`;
    const paddedM = month < 10 ? `0${month}` : `${month}`;

    const val = resolveSheetRowValueForDate(row, dateObj, cycleDates, headerLabels);
    if (val) {
      attendance[`${year}-${paddedM}-${paddedD}`] = val;
      attendance[`${paddedD}/${paddedM}`] = val;
      attendance[`${d}/${month}`] = val;
    }
  });

  return attendance;
}

/**
 * Resolves an attendance cell value for `dateObj` from an `emp.attendance` map
 * (either newly normalized by `buildCycleAttendanceMapFromSheetRow` or loaded from Firestore `attendance_history`).
 *
 * If the map already contains explicit month-qualified keys (e.g. `YYYY-MM-DD` or `DD/MM`),
 * it will NEVER fall back to bare day keys (`1..31`), preventing cross-month leakage.
 * Legacy snapshots containing ONLY bare keys `1..31` are still guarded by `isGenericDayAllowedForDate`.
 */
export function resolveAttendanceMapValueForDate(
  attendanceMap: Record<string, any> | null | undefined,
  dateObj: Date,
  cycleDates: Date[]
): string {
  if (!attendanceMap) return '';

  const d = dateObj.getDate();
  const year = dateObj.getFullYear();
  const month = dateObj.getMonth() + 1;
  const paddedD = d < 10 ? `0${d}` : `${d}`;
  const paddedM = month < 10 ? `0${month}` : `${month}`;

  const directExplicit =
    attendanceMap[`${year}-${paddedM}-${paddedD}`] ??
    attendanceMap[`${paddedD}/${paddedM}/${year}`] ??
    attendanceMap[`${d}/${month}/${year}`] ??
    attendanceMap[`${paddedD}/${paddedM}`] ??
    attendanceMap[`${d}/${month}`] ??
    attendanceMap[`${d}/${paddedM}`] ??
    attendanceMap[`${paddedD}/${month}`];

  const cleanedDirect = cleanAttendanceCellStr(directExplicit);
  if (cleanedDirect) return cleanedDirect;

  const keys = Object.keys(attendanceMap);
  let hasAnyExplicitDateKey = false;

  for (const rawKey of keys) {
    const parsedKey = parseExplicitDateKey(rawKey);
    if (parsedKey) {
      hasAnyExplicitDateKey = true;
      if (
        parsedKey.month === month &&
        parsedKey.day === d &&
        (!parsedKey.year || parsedKey.year === year)
      ) {
        const cleaned = cleanAttendanceCellStr(attendanceMap[rawKey]);
        if (cleaned) return cleaned;
      }
    }
  }

  // If the map uses explicit date keys, never fall back to bare day numbers
  if (hasAnyExplicitDateKey) {
    return '';
  }

  // Legacy bare-day-only history maps (e.g. 2026-6, 2026-7, 2026-8): guard by cycle month ownership
  if (!isGenericDayAllowedForDate(dateObj, cycleDates)) {
    return '';
  }

  return (
    cleanAttendanceCellStr(attendanceMap[String(d)]) ||
    cleanAttendanceCellStr(attendanceMap[paddedD]) ||
    ''
  );
}


