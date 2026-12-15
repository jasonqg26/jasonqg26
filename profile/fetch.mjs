import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const configPath = path.join(__dirname, 'config.json');
const outDir = path.join(__dirname, 'data');
const outPath = path.join(outDir, 'github.json');

const QUERY = `
query($login: String!) {
  user(login: $login) {
    followers {
      totalCount
    }
    pullRequests {
      totalCount
    }
    issues {
      totalCount
    }
    contributionsCollection {
      totalCommitContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            contributionLevel
          }
        }
      }
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false) {
      totalCount
      nodes {
        stargazerCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
  }
}
`;

const LEVEL_MAP = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4
};

function computeStreaks(days) {
  let longestCount = 0;
  let longestStart = null;
  let longestEnd = null;
  let longestDates = [];

  let runCount = 0;
  let runStart = null;
  let runDates = [];

  for (const day of days) {
    if (day.contributionCount > 0) {
      if (runCount === 0) runStart = day.date;
      runCount += 1;
      runDates.push(day.date);
      if (runCount > longestCount) {
        longestCount = runCount;
        longestStart = runStart;
        longestEnd = day.date;
        longestDates = [...runDates];
      }
    } else {
      runCount = 0;
      runStart = null;
      runDates = [];
    }
  }

  // Current streak: walk backwards from the latest day; allow today to be 0 if yesterday had contributions
  let currentCount = 0;
  let currentStart = null;
  let currentEnd = null;
  if (days.length > 0) {
    let idx = days.length - 1;
    if (days[idx].contributionCount === 0 && idx > 0 && days[idx - 1].contributionCount > 0) {
      idx -= 1;
    }
    if (days[idx].contributionCount > 0) {
      currentEnd = days[idx].date;
      while (idx >= 0 && days[idx].contributionCount > 0) {
        currentCount += 1;
        currentStart = days[idx].date;
        idx -= 1;
      }
    }
  }

  return {
    currentStreak: { count: currentCount, start: currentStart, end: currentEnd },
    longestStreak: { count: longestCount, start: longestStart, end: longestEnd, dates: longestDates }
  };
}

async function main() {
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!token) {
    console.log('GITHUB_TOKEN is not set; skipping fetch (cards will use sample data).');
    process.exit(0);
  }

  const config = JSON.parse(await readFile(configPath, 'utf8'));
  const username = config.username;

  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': `${username}-profile-cards`
    },
    body: JSON.stringify({ query: QUERY, variables: { login: username } })
  });

  if (!response.ok) {
    throw new Error(`GitHub GraphQL error: ${response.status} ${response.statusText}`);
  }

  const json = await response.json();
  if (json.errors?.length) {
    throw new Error(`GitHub GraphQL returned errors: ${JSON.stringify(json.errors)}`);
  }

  const user = json.data?.user;
  if (!user) {
    throw new Error(`GitHub user "${username}" not found.`);
  }

  const calendar = user.contributionsCollection.contributionCalendar;
  const weeks = calendar.weeks || [];
  const flatDays = weeks.flatMap((w) => w.contributionDays || []);
  const { currentStreak, longestStreak } = computeStreaks(flatDays);

  let stars = 0;
  const langTotals = new Map();
  for (const repo of user.repositories.nodes || []) {
    stars += repo.stargazerCount || 0;
    for (const edge of repo.languages?.edges || []) {
      const name = edge.node?.name;
      if (!name) continue;
      const prev = langTotals.get(name) || { name, color: edge.node?.color || '#E1141A', size: 0 };
      prev.size += edge.size || 0;
      langTotals.set(name, prev);
    }
  }

  const totalBytes = [...langTotals.values()].reduce((acc, item) => acc + item.size, 0);
  const languages = [...langTotals.values()]
    .sort((a, b) => b.size - a.size)
    .map((item) => ({
      name: item.name,
      color: item.color,
      size: item.size,
      percent: totalBytes > 0 ? (item.size / totalBytes) * 100 : 0
    }));

  const commits =
    (user.contributionsCollection.totalCommitContributions || 0) +
    (user.contributionsCollection.restrictedContributionsCount || 0);

  const payload = {
    fetchedAt: new Date().toISOString(),
    username,
    stats: {
      commits,
      pullRequests: user.pullRequests.totalCount || 0,
      issues: user.issues.totalCount || 0,
      stars,
      repos: user.repositories.totalCount || 0,
      followers: user.followers.totalCount || 0
    },
    contributions: {
      total: calendar.totalContributions || 0,
      weeks: weeks.map((w) =>
        (w.contributionDays || []).map((d) => ({
          date: d.date,
          count: d.contributionCount,
          level: LEVEL_MAP[d.contributionLevel] ?? undefined
        }))
      ),
      currentStreak,
      longestStreak
    },
    languages
  };

  await mkdir(outDir, { recursive: true });
  await writeFile(outPath, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(`Saved GitHub data for ${username} to ${path.relative(rootDir, outPath)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
