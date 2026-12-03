#!/usr/bin/env node
// Builds the animated SVGs in assets/ and README.md from live GitHub + weather data.
//   node scripts/generate.mjs            live (needs GH_TOKEN or GITHUB_TOKEN)
//   node scripts/generate.mjs --fixture  offline, from scripts/fixtures/sample.json
// If live data can't be fetched the script exits non-zero before writing anything,
// so the SVGs already in the repo stay as they are.

import fs from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { scene } from './svg/scene.mjs';
import { about, stats, heading, projectCard, activity } from './svg/cards.mjs';
import { rng } from './svg/util.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(await fs.readFile(path.join(ROOT, 'config.json'), 'utf8'));
const FIXTURE = process.argv.includes('--fixture');
// Fixture-only preview overrides: --weather=clear|cloudy|rain|storm and --day.
const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1];

const LEVEL = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };

// ---------------- weather ----------------
function weatherKind(code) {
  if ([95, 96, 99].includes(code)) return ['storm', 'thunderstorm'];
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return ['rain', 'rain'];
  if (code === 0 || code === 1) return ['clear', 'clear'];
  if (code === 45 || code === 48) return ['cloudy', 'fog'];
  return ['cloudy', 'cloudy'];
}

async function fetchWeather() {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${cfg.latitude}&longitude=${cfg.longitude}` +
    `&current=temperature_2m,weather_code,is_day&timezone=${encodeURIComponent(cfg.timezone)}`;
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'profile-readme-generator' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { current } = await res.json();
    const [kind, label] = weatherKind(current.weather_code);
    return { kind, label, temp: current.temperature_2m, isDay: current.is_day === 1 };
  } catch (e) {
    // Weather is decoration: fall back to a calm night instead of failing the run.
    console.warn(`weather unavailable (${e.message}); using fallback`);
    return { kind: 'clear', label: 'clear', temp: 27, isDay: false };
  }
}

function localClock() {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: cfg.timezone, hour: 'numeric', minute: 'numeric', hourCycle: 'h23' })
    .formatToParts(new Date());
  return { h: +parts.find((p) => p.type === 'hour').value, m: +parts.find((p) => p.type === 'minute').value };
}

// ---------------- github ----------------
async function gql(query, variables) {
  const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
  if (!token) throw new Error('Set GH_TOKEN (or GITHUB_TOKEN) to fetch live data, or run with --fixture.');
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-readme-generator' },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.errors) throw new Error(`GitHub GraphQL: ${res.status} ${JSON.stringify(json.errors ?? json)}`);
  return json.data;
}

function streaks(days) {
  let best = 0, run = 0;
  for (const d of days) { run = d.count > 0 ? run + 1 : 0; best = Math.max(best, run); }
  let i = days.length - 1;
  if (i >= 0 && days[i].count === 0) i--; // today may simply not have started yet
  let current = 0;
  while (i >= 0 && days[i].count > 0) { current++; i--; }
  return { current, best };
}

async function fetchGitHub() {
  const featured = cfg.featured
    .map((name, i) => `f${i}: repository(owner: $login, name: ${JSON.stringify(name)}) { name description url stargazerCount primaryLanguage { name color } }`)
    .join('\n');
  const yearFrom = new Date(Date.UTC(new Date().getUTCFullYear(), 0, 1)).toISOString();
  const data = await gql(`
    query($login: String!, $yearFrom: DateTime!) {
      user(login: $login) {
        login
        followers { totalCount }
        pullRequests { totalCount }
        publicRepos: repositories(ownerAffiliations: OWNER, privacy: PUBLIC) { totalCount }
        owned: repositories(first: 100, ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false) {
          nodes { stargazerCount languages(first: 8, orderBy: {field: SIZE, direction: DESC}) { edges { size node { name color } } } }
        }
        recent: repositories(first: 6, ownerAffiliations: OWNER, privacy: PUBLIC, orderBy: {field: PUSHED_AT, direction: DESC}) {
          nodes { defaultBranchRef { target { ... on Commit {
            history(first: 3) { nodes { abbreviatedOid messageHeadline committedDate author { user { login } } } }
          } } } }
        }
        cc: contributionsCollection {
          totalCommitContributions
          contributionCalendar { weeks { contributionDays { date weekday contributionCount contributionLevel } } }
        }
        year: contributionsCollection(from: $yearFrom) { contributionCalendar { totalContributions } }
      }
      ${featured}
    }`, { login: cfg.login, yearFrom });

  const u = data.user;
  if (!u) throw new Error(`GitHub user ${cfg.login} not found`);

  const langs = new Map();
  let stars = 0;
  for (const repo of u.owned.nodes) {
    stars += repo.stargazerCount;
    for (const e of repo.languages.edges) {
      const cur = langs.get(e.node.name) ?? { name: e.node.name, color: e.node.color, size: 0 };
      cur.size += e.size;
      langs.set(e.node.name, cur);
    }
  }

  const login = u.login.toLowerCase();
  const commitsAll = u.recent.nodes
    .flatMap((r) => r.defaultBranchRef?.target?.history?.nodes ?? [])
    .filter((c) => !c.author?.user || c.author.user.login.toLowerCase() === login)
    .sort((a, b) => b.committedDate.localeCompare(a.committedDate));

  const weeksRaw = u.cc.contributionCalendar.weeks;
  const days = weeksRaw.flatMap((w) => w.contributionDays).map((d) => ({ count: d.contributionCount }));
  const { current, best } = streaks(days);
  const weeks = weeksRaw.slice(-26).map((w) => {
    const col = Array(7).fill(null);
    for (const d of w.contributionDays) col[d.weekday] = LEVEL[d.contributionLevel] ?? 0;
    return col;
  });

  const projects = cfg.featured.map((name, i) => {
    const r = data[`f${i}`];
    if (!r) console.warn(`featured repo ${name} not found; showing it without details`);
    return {
      name: r?.name ?? name,
      description: r?.description ?? '',
      stars: r?.stargazerCount ?? 0,
      language: r?.primaryLanguage?.name ?? '',
      languageColor: r?.primaryLanguage?.color ?? '',
      url: r?.url ?? `https://github.com/${cfg.login}/${name}`,
    };
  });

  return {
    followers: u.followers.totalCount,
    repos: u.publicRepos.totalCount,
    stars,
    commits: u.cc.totalCommitContributions,
    prs: u.pullRequests.totalCount,
    currentStreak: current,
    bestStreak: best,
    thisYear: u.year.contributionCalendar.totalContributions,
    weeks,
    commitsRecent: commitsAll.slice(0, 3).map((c) => ({ oid: c.abbreviatedOid, msg: c.messageHeadline })),
    languages: [...langs.values()].sort((a, b) => b.size - a.size).slice(0, 7),
    projects,
  };
}

// ---------------- avatar ----------------
// The picture is embedded as a base64 data URI (external URLs don't load inside SVG-as-<img>).
// A pixelated copy (36px blocks scaled to 144px) lives next to the source as <name>-px.png; it is
// made with ffmpeg when missing. Delete that copy after changing the source picture so it gets rebuilt.
async function loadAvatar() {
  if (!cfg.avatar) return null;
  const src = path.join(ROOT, cfg.avatar);
  const small = src.replace(/\.\w+$/, '-px.png');
  const mime = (p) => (p.endsWith('.webp') ? 'image/webp' : p.endsWith('.png') ? 'image/png' : 'image/jpeg');
  const uri = async (p) => `data:${mime(p)};base64,${(await fs.readFile(p)).toString('base64')}`;
  try { return await uri(small); } catch {}
  try {
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-vf', 'scale=36:36:flags=area,scale=144:144:flags=neighbor', small]);
    return await uri(small);
  } catch (e) {
    console.warn(`could not pixelate avatar (${e.message.split('\n')[0]}); embedding the original`);
    try { return await uri(src); } catch { return null; }
  }
}

// ---------------- fixture ----------------
async function loadFixture() {
  const f = JSON.parse(await fs.readFile(path.join(ROOT, 'scripts/fixtures/sample.json'), 'utf8'));
  // 26 weeks of believable activity; the last `currentStreak` days are all active.
  const rand = rng('fixture-calendar');
  const total = 26 * 7, todayIdx = total - 3;
  const weeks = Array.from({ length: 26 }, () => Array(7).fill(null));
  for (let i = 0; i <= todayIdx; i++) {
    const active = i > todayIdx - f.currentStreak;
    const x = rand();
    const lvl = active ? 1 + Math.floor(x * x * 4) : x < 0.45 ? 0 : 1 + Math.floor(x * 3);
    weeks[Math.floor(i / 7)][i % 7] = Math.min(4, lvl);
  }
  const weather = { ...f.weather };
  if (arg('weather')) Object.assign(weather, { kind: arg('weather'), label: arg('weather') === 'storm' ? 'thunderstorm' : arg('weather') });
  if (process.argv.includes('--day')) weather.isDay = true;
  return { ...f, weather, weeks, commitsRecent: f.commits_recent };
}

// ---------------- render ----------------
function readme(d) {
  const links = [`[GitHub](https://github.com/${cfg.login})`];
  if (cfg.website) links.push(`[Website](${cfg.website})`);
  const card = (p, i) => `<a href="${p.url}"><img src="assets/project-${i}.svg" width="49%" alt="${p.name}"></a>`;
  return `<!-- Generated by scripts/generate.mjs. Edit config.json, not this file. -->
<div align="center">

<img src="assets/scene.svg" width="100%" alt="A pixel-art jeepney with ${cfg.signName} on its roof sign driving through ${cfg.city}, with live weather in the sky, the local time, recent commits on its route board, and a cat riding on the roof.">

</div>

<sub>A jeepney ride through ${cfg.city}: the sky shows the weather there, the clock shows the local time when it was last drawn, the route board types out my latest commits, and the stripes along the side are the languages I write.</sub>

${links.join(' · ')}

<img src="assets/about.svg" width="100%" alt="About ${cfg.name}: a pixel portrait of him smiling at his laptop, with his tagline and GitHub numbers">

<img src="assets/stats.svg" width="100%" alt="${d.commits} commits, ${d.prs} pull requests, ${d.stars} stars, ${d.bestStreak}-day best streak">

<img src="assets/projects-heading.svg" width="100%" alt="Projects">

<p>
${card(d.projects[0], 0)}
${card(d.projects[1], 1)}
</p>
<p>
${card(d.projects[2], 2)}
${card(d.projects[3], 3)}
</p>

<img src="assets/activity.svg" width="100%" alt="Activity: ${d.currentStreak}-day current streak, ${d.thisYear} contributions this year">

`;
}

const base = FIXTURE ? await loadFixture() : await fetchGitHub();
const weather = FIXTURE ? base.weather : await fetchWeather();
const clock = FIXTURE ? base.clock : localClock();
const d = { ...base, weather, clock, name: cfg.name, tagline: cfg.tagline, city: cfg.city, avatar: await loadAvatar() };
d.projects = d.projects.slice(0, 4);
const doodleFor = Object.fromEntries(Object.entries(cfg.doodles ?? {}).map(([k, v]) => [k.toLowerCase(), v]));
d.projects.forEach((p) => { p.doodle = doodleFor[String(p.name).toLowerCase()]; });
while (d.projects.length < 4) d.projects.push({ name: '—', description: '', stars: 0, language: '', url: `https://github.com/${cfg.login}` });

const files = {
  'assets/scene.svg': scene({ weather, clock, commits: d.commitsRecent, languages: d.languages, displayName: cfg.signName, city: cfg.city.replace(/ City$/, '') }),
  'assets/about.svg': about(d),
  'assets/stats.svg': stats(d),
  'assets/projects-heading.svg': heading('Projects'),
  ...Object.fromEntries(d.projects.map((p, i) => [`assets/project-${i}.svg`, projectCard(p, i)])),
  'assets/activity.svg': activity(d),
  'README.md': readme(d),
};

await fs.mkdir(path.join(ROOT, 'assets'), { recursive: true });
for (const [rel, content] of Object.entries(files)) {
  await fs.writeFile(path.join(ROOT, rel), content);
  console.log(`wrote ${rel} (${content.length} bytes)`);
}
