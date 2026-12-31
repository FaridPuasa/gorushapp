import { useState, useEffect } from 'react';
import { getBruneiNow } from './bruneiTime';
import { api } from './api';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

function isMohImmediateAvailable(d) {
  const day = d.getUTCDay(); // 0=Sun ... 6=Sat
  const minutes = d.getUTCHours() * 60 + d.getUTCMinutes();
  const allowedDays = [1, 2, 3, 4, 6]; // Mon, Tue, Wed, Thu, Sat
  if (!allowedDays.includes(day) || minutes < 8 * 60) return false;
  if (day === 6) return minutes < 11 * 60; // Saturday cutoff 11:00am
  // One-off early close for New Year's Eve 2026 — cutoff 12:00pm instead of the usual 2:00pm.
  if (d.getUTCFullYear() === 2026 && d.getUTCMonth() === 11 && d.getUTCDate() === 31) return minutes < 12 * 60;
  return minutes < 14 * 60; // Mon-Thu cutoff 2:00pm
}

function isJpmcImmediateAvailable(d) {
  const day = d.getUTCDay();
  const minutes = d.getUTCHours() * 60 + d.getUTCMinutes();
  const allowedDays = [1, 2, 3, 4, 5, 6]; // Mon-Sat
  return allowedDays.includes(day) && minutes >= 8 * 60 && minutes < 11 * 60;
}

// Shared by both MOH and JPMC's Express and Self Collect charges.
function isExpressOrSelfCollectAvailable(d) {
  const day = d.getUTCDay();
  const minutes = d.getUTCHours() * 60 + d.getUTCMinutes();
  const allowedDays = [0, 1, 2, 3, 4]; // Sun-Thu
  if (!allowedDays.includes(day)) return false;
  if (day === 4) return minutes < 10 * 60 + 30; // Thursday cutoff 10:30am
  return true;
}

function isLocalDeliveryExpressAvailable(d) {
  const day = d.getUTCDay();
  const minutes = d.getUTCHours() * 60 + d.getUTCMinutes();
  const allowedDays = [1, 2, 3, 4, 5, 6]; // Mon-Sat
  if (!allowedDays.includes(day)) return false;
  if (day === 6) return minutes < 11 * 60; // Saturday cutoff 11:00am
  return true;
}

// getBruneiNow() shifts real UTC-now forward 8h so its UTC getters read as Brunei wall-clock
// (see bruneiTime.js) — Date.UTC(y, m, d, ...) for a plain calendar date lands in that same
// shifted domain, so comparing their .getTime() values directly is valid and DST-free.
function holidayMidnightMs(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function isBlockedSameDay(nowMs, holidayMs) {
  return Math.floor(nowMs / ONE_DAY_MS) === Math.floor(holidayMs / ONE_DAY_MS);
}

// Blocked from 2 days before the holiday at 10:30am through the end of the day before it —
// e.g. a Thursday holiday blocks from Tuesday 10:30am through end of Wednesday, generalized
// to whichever weekday the holiday falls on.
function isBlockedTwoDaysBefore(nowMs, holidayMs) {
  const blockStart = holidayMs - 2 * ONE_DAY_MS + (10 * 60 + 30) * 60 * 1000;
  const blockEnd = holidayMs - 1 * ONE_DAY_MS + ONE_DAY_MS - 1;
  return nowMs >= blockStart && nowMs <= blockEnd;
}

// Immediate orders are blocked on the holiday itself, plus — since Immediate doesn't run on
// Fridays or Sundays anyway — on the adjacent working day that would otherwise follow one of
// those closed days: a Friday holiday also blocks Saturday, and a Sunday holiday also blocks
// Monday.
function isImmediateHolidayBlock(nowMs, holidayMs) {
  if (isBlockedSameDay(nowMs, holidayMs)) return true;
  const holidayDay = new Date(holidayMs).getUTCDay();
  if (holidayDay === 5 || holidayDay === 0) {
    return isBlockedSameDay(nowMs, holidayMs + ONE_DAY_MS);
  }
  return false;
}

// Per-product, per-charge-code rules. Anything not listed here (e.g. Standard, Drop off,
// PHC's Standard) has no day/time or holiday restriction.
const RULES = {
  pharmacymoh: {
    Immediate: { available: isMohImmediateAvailable, holidayBlock: isImmediateHolidayBlock },
    Express: { available: isExpressOrSelfCollectAvailable, holidayBlock: isBlockedTwoDaysBefore },
    'Self Collect': { available: isExpressOrSelfCollectAvailable, holidayBlock: isBlockedTwoDaysBefore },
  },
  pharmacyjpmc: {
    Immediate: { available: isJpmcImmediateAvailable, holidayBlock: isImmediateHolidayBlock },
    Express: { available: isExpressOrSelfCollectAvailable, holidayBlock: isBlockedTwoDaysBefore },
    'Self Collect': { available: isExpressOrSelfCollectAvailable, holidayBlock: isBlockedTwoDaysBefore },
  },
  localdelivery: {
    Express: { available: isLocalDeliveryExpressAvailable, holidayBlock: isBlockedSameDay },
  },
};

export function isChargeCurrentlyAvailable(product, code, holidayDates = []) {
  const rule = RULES[product]?.[code];
  if (!rule) return true;

  const now = getBruneiNow();
  if (!rule.available(now)) return false;
  if (holidayDates.length === 0) return true;

  const nowMs = now.getTime();
  return !holidayDates.some((dateStr) => rule.holidayBlock(nowMs, holidayMidnightMs(dateStr)));
}

// For the UI only: tells a schedule closure (outside allowed day/time) apart from a holiday
// closure, so the picker can show "closed for public holiday" instead of the generic note.
// Returns null when the charge is currently available.
export function getChargeUnavailableReason(product, code, holidayDates = []) {
  const rule = RULES[product]?.[code];
  if (!rule) return null;

  const now = getBruneiNow();
  if (!rule.available(now)) return 'schedule';

  const nowMs = now.getTime();
  const blockedByHoliday = holidayDates.some((dateStr) => rule.holidayBlock(nowMs, holidayMidnightMs(dateStr)));
  return blockedByHoliday ? 'holiday' : null;
}

// Fetched once per mount — the charge picker needs this list to grey out options
// consistently with what the server will actually accept when the order is submitted.
export function useHolidayDates() {
  const [holidayDates, setHolidayDates] = useState([]);
  useEffect(() => {
    api.get('/api/holidays')
      .then((res) => setHolidayDates(res.data.map((h) => h.date)))
      .catch(() => {});
  }, []);
  return holidayDates;
}

const AVAILABILITY_NOTES = {
  pharmacymoh: {
    Immediate: 'Mon, Tue, Wed & Thu, 8:00am–2:00pm; Sat, 8:00am–11:00am',
    Express: 'Sun–Thu (Thu until 10:30am)',
    'Self Collect': 'Sun–Thu (Thu until 10:30am)',
  },
  pharmacyjpmc: {
    Immediate: 'Mon–Sat, 8:00am–11:00am',
    Express: 'Sun–Thu (Thu until 10:30am)',
    'Self Collect': 'Sun–Thu (Thu until 10:30am)',
  },
  localdelivery: {
    Express: 'Mon–Sat (Sat until 11:00am)',
  },
};

export function getAvailabilityNote(product, code) {
  return AVAILABILITY_NOTES[product]?.[code] || null;
}

// The Standard/Express processing & delivery notice: shown regardless of time on Sunday
// (pharmacies are closed, so "placed today" always slips to the next working day), on every
// other day only once the 10:30am cutoff has passed, and additionally on Friday for pharmacymoh
// only — that pharmacy is closed Fridays, unlike pharmacyjpmc (see isJpmcImmediateAvailable
// above, which allows Friday).
export function getTimelineNoteVariant(product) {
  const now = getBruneiNow();
  const day = now.getUTCDay(); // 0 = Sunday, 5 = Friday
  if (day === 0 || (day === 5 && product === 'pharmacymoh')) return 'sunday';
  const minutes = now.getUTCHours() * 60 + now.getUTCMinutes();
  return minutes >= 10 * 60 + 30 ? 'weekday' : null;
}
