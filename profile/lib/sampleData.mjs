import { mulberry32 } from './utils.mjs';

export function buildSampleData(username) {
  const rand = mulberry32(20261215);
  const weeks = [];
  const end = new Date('2026-12-15T00:00:00Z');
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 52 * 7 + 1);

  let total = 0;
  const streakStartIdx = 38 * 7 + 2;
  const streakLen = 19;

  for (let w = 0; w < 52; w += 1) {
    const week = [];
    for (let d = 0; d < 7; d += 1) {
      const idx = w * 7 + d;
      const cur = new Date(start);
      cur.setUTCDate(cur.getUTCDate() + idx);
      const date = cur.toISOString().slice(0, 10);

      let count = 0;
      if (idx >= streakStartIdx && idx < streakStartIdx + streakLen) {
        count = 2 + Math.floor(rand() * 7);
      } else if (idx >= 51 * 7 + 1) {
        count = 1 + Math.floor(rand() * 4);
      } else {
        const r = rand();
        if (r > 0.72) count = 5 + Math.floor(rand() * 6);
        else if (r > 0.45) count = 2 + Math.floor(rand() * 3);
        else if (r > 0.30) count = 1;
      }

      total += count;
      week.push({ date, count });
    }
    weeks.push(week);
  }

  const flat = weeks.flat();
  const longestDates = flat.slice(streakStartIdx, streakStartIdx + streakLen).map((x) => x.date);

  return {
    isSample: true,
    username,
    stats: {
      commits: 412,
      pullRequests: 28,
      issues: 19,
      stars: 14,
      repos: 7,
      followers: 12
    },
    contributions: {
      total,
      weeks,
      currentStreak: {
        count: 6,
        start: flat[51 * 7 + 1].date,
        end: flat[flat.length - 1].date
      },
      longestStreak: {
        count: streakLen,
        start: longestDates[0],
        end: longestDates[longestDates.length - 1],
        dates: longestDates
      }
    },
    languages: [
      { name: 'TypeScript', color: '#3178c6', percent: 38 },
      { name: 'Python', color: '#3572A5', percent: 26 },
      { name: 'JavaScript', color: '#f1e05a', percent: 18 },
      { name: 'CSS', color: '#663399', percent: 11 },
      { name: 'HTML', color: '#e34c26', percent: 7 }
    ]
  };
}
