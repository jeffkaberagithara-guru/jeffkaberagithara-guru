import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const USERNAME = process.env.PROFILE_GITHUB_USERNAME || 'jeffkaberagithara-guru';
const OUTPUT = resolve(dirname(fileURLToPath(import.meta.url)), '../stats/profile-dashboard.svg');
const PALETTE = ['#8B75FF', '#42DCC5', '#FF806F', '#C4F36C', '#73A9FF', '#F4B860'];

function escapeXml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;',
  })[char]);
}

async function fetchPublicRepositories() {
  const repositories = [];
  for (let page = 1; page <= 10; page += 1) {
    const url = new URL(`https://api.github.com/users/${encodeURIComponent(USERNAME)}/repos`);
    url.searchParams.set('type', 'owner');
    url.searchParams.set('sort', 'updated');
    url.searchParams.set('per_page', '100');
    url.searchParams.set('page', String(page));

    const response = await fetch(url, {
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'jkg-profile-dashboard',
      },
      signal: AbortSignal.timeout(20000),
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`GitHub API request failed (${response.status}): ${body.slice(0, 300)}`);
    }

    const batch = await response.json();
    if (!Array.isArray(batch)) throw new Error('GitHub API returned an unexpected repository payload.');
    repositories.push(...batch.filter((repo) => repo && repo.private === false));
    if (batch.length < 100) break;
  }

  if (repositories.length === 0) throw new Error('No public repositories were returned; refusing to publish empty statistics.');
  return repositories;
}

function makeDashboard({ repositories, stars, forks, languages, refreshedAt }) {
  const safeDate = escapeXml(refreshedAt);
  const metrics = [
    { x: 42, label: 'PUBLIC REPOSITORIES', value: repositories, accent: PALETTE[0], note: 'Public projects on GitHub' },
    { x: 430, label: 'STARS RECEIVED', value: stars, accent: PALETTE[1], note: 'Across original public repositories' },
    { x: 818, label: 'FORKS RECEIVED', value: forks, accent: PALETTE[2], note: 'Across original public repositories' },
  ];
  const cards = metrics.map((metric) => `
    <g transform="translate(${metric.x} 100)">
      <rect width="340" height="132" rx="18" fill="#171E37" stroke="#343B5D" stroke-width="1" />
      <rect width="5" height="132" rx="2.5" fill="${metric.accent}" />
      <text x="26" y="34" fill="#A9B2D0" font-family="Arial, Helvetica, sans-serif" font-size="13" font-weight="700" letter-spacing="1.8">${metric.label}</text>
      <text x="26" y="89" fill="#FFFFFF" font-family="Arial, Helvetica, sans-serif" font-size="46" font-weight="800">${metric.value.toLocaleString('en-US')}</text>
      <text x="27" y="114" fill="#8690B0" font-family="Arial, Helvetica, sans-serif" font-size="12">${metric.note}</text>
    </g>`).join('');

  const langItems = languages.slice(0, 5);
  const total = langItems.reduce((sum, item) => sum + item.count, 0) || 1;
  let barX = 44;
  const barWidth = 1112;
  const bars = langItems.map((item, index) => {
    const segment = (item.count / total) * barWidth;
    const rect = `<rect x="${barX.toFixed(1)}" y="285" width="${Math.max(0, segment - 4).toFixed(1)}" height="12" rx="6" fill="${PALETTE[index % PALETTE.length]}" />`;
    barX += segment;
    return rect;
  }).join('');
  const legends = langItems.map((item, index) => {
    const x = 46 + index * 220;
    return `<circle cx="${x}" cy="326" r="5" fill="${PALETTE[index % PALETTE.length]}"/><text x="${x + 14}" y="331" fill="#D8DDF0" font-family="Arial, Helvetica, sans-serif" font-size="13">${escapeXml(item.name)} <tspan fill="#8D96B5">${item.count}</tspan></text>`;
  }).join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="360" viewBox="0 0 1200 360" role="img" aria-labelledby="title desc">
  <title id="title">Jeff Kabera Githara — GitHub activity snapshot</title>
  <desc id="desc">Automatically refreshed metrics for public repositories, stars, forks and primary repository languages.</desc>
  <defs>
    <linearGradient id="background" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#0B1022"/><stop offset="1" stop-color="#211638"/></linearGradient>
    <linearGradient id="headline" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#42DCC5"/><stop offset=".55" stop-color="#A996FF"/><stop offset="1" stop-color="#FF806F"/></linearGradient>
  </defs>
  <rect width="1200" height="360" rx="22" fill="url(#background)"/>
  <circle cx="1110" cy="-8" r="190" fill="#8B75FF" opacity=".08"/>
  <text x="44" y="46" fill="#B7C0DD" font-family="Arial, Helvetica, sans-serif" font-size="12" font-weight="700" letter-spacing="3">JKG / GITHUB DASHBOARD</text>
  <text x="44" y="78" fill="url(#headline)" font-family="Arial, Helvetica, sans-serif" font-size="23" font-weight="800">A little progress, measured.</text>
  ${cards}
  <text x="44" y="262" fill="#A9B2D0" font-family="Arial, Helvetica, sans-serif" font-size="12" font-weight="700" letter-spacing="1.8">PRIMARY LANGUAGES ACROSS PUBLIC REPOSITORIES · REPOSITORY COUNTS</text>
  <rect x="44" y="285" width="1112" height="12" rx="6" fill="#252D49"/>
  ${bars}
  ${legends}
  <text x="1154" y="346" text-anchor="end" fill="#707B9F" font-family="monospace" font-size="10">UPDATED ${safeDate} · UTC</text>
</svg>`;
}

const repositories = await fetchPublicRepositories();
const originalRepositories = repositories.filter((repo) => !repo.fork);
const stars = originalRepositories.reduce((sum, repo) => sum + (Number(repo.stargazers_count) || 0), 0);
const forks = originalRepositories.reduce((sum, repo) => sum + (Number(repo.forks_count) || 0), 0);
const languageCounts = new Map();
for (const repo of originalRepositories) {
  if (repo.language) languageCounts.set(repo.language, (languageCounts.get(repo.language) || 0) + 1);
}
const languages = [...languageCounts.entries()]
  .map(([name, count]) => ({ name, count }))
  .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

const now = new Date();
const refreshedAt = now.toISOString().slice(0, 16).replace('T', ' ');
const svg = makeDashboard({
  repositories: repositories.length,
  stars,
  forks,
  languages,
  refreshedAt,
});

await mkdir(dirname(OUTPUT), { recursive: true });
await writeFile(OUTPUT, svg, 'utf8');
console.log(`Updated ${OUTPUT}`);
console.log(JSON.stringify({ publicRepositories: repositories.length, stars, forks, languages: languages.slice(0, 5), refreshedAt }, null, 2));
