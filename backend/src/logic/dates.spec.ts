import { isIsoDate, parseDate } from './dates.js';

describe('parseDate', () => {
  it.each([
    ['2026-01-18', '2026-01-18'],
    ['2026/1/8', '2026-01-08'],
    ['2026.01.18', '2026-01-18'],
    ['2026年1月18日', '2026-01-18'],
    ['２０２６年１月１８日', '2026-01-18'],
    ['令和8年2月5日', '2026-02-05'],
    ['令和元年5月1日', '2019-05-01'],
    ['R8.2.5', '2026-02-05'],
    ['平成31年4月30日', '2019-04-30'],
    ['2026年1月18日(日)', '2026-01-18'],
    ['2026 1 15', '2026-01-15'],
    ['2026  2  15', '2026-02-15'],
  ])('reads %s as %s', (printed, expected) => {
    expect(parseDate(printed)).toBe(expected);
  });

  it.each(['', '1/20', '2026-02-30', '令和8年13月1日', 'next week'])(
    'returns null for %j',
    (printed) => {
      expect(parseDate(printed)).toBeNull();
    },
  );

  it('returns null for missing input', () => {
    expect(parseDate(null)).toBeNull();
    expect(parseDate(undefined)).toBeNull();
  });
});

describe('isIsoDate', () => {
  it('accepts real dates only', () => {
    expect(isIsoDate('2026-02-28')).toBe(true);
    expect(isIsoDate('2028-02-29')).toBe(true);
    expect(isIsoDate('2026-02-29')).toBe(false);
    expect(isIsoDate('2026-2-1')).toBe(false);
    expect(isIsoDate(null)).toBe(false);
  });
});
