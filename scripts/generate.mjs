#!/usr/bin/env node
// Builds the SVG cards in assets/ and README.md from live GitHub data.
//   node scripts/generate.mjs            live (needs GH_TOKEN or GITHUB_TOKEN)
//   node scripts/generate.mjs --fixture  offline, from scripts/fixtures/sample.json
// If live data can't be fetched the script exits non-zero before writing anything,
// so the files already in the repo stay as they are.

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hero, pilot, missions, powerups, achievements } from './svg/signal.mjs';
import { esc, rng } from './svg/util.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(await fs.readFile(path.join(ROOT, 'config.json'), 'utf8'));
const FIXTURE = process.argv.includes('--fixture');
const today = new Intl.DateTimeFormat('en-CA', { timeZone: cfg.timezone }).format(new Date()); // YYYY-MM-DD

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

const REPO = 'name url description stargazerCount pushedAt primaryLanguage { name color }';
const LEVELS = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'];

const toRepo = (r) => ({
  name: r.name, url: r.url, description: r.description, stars: r.stargazerCount, pushedAt: r.pushedAt,
  language: r.primaryLanguage?.name, color: r.primaryLanguage?.color,
});

async function fetchGitHub() {
  const { user: u } = await gql(`
    query($login: String!) {
      user(login: $login) {
        login bio
        followers { totalCount }
        all: repositories(ownerAffiliations: OWNER, privacy: PUBLIC) { totalCount }
        owned: repositories(first: 100, ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false) {
          nodes { ${REPO} languages(first: 8, orderBy: {field: SIZE, direction: DESC}) { edges { size node { name color } } } }
        }
        contributionsCollection { contributionYears }
      }
    }`, { login: cfg.login });
  if (!u) throw new Error(`GitHub user ${cfg.login} not found`);

  // every year of contributions, so streaks can cross New Year
  const years = u.contributionsCollection.contributionYears;
  const calendar = years.map((y) => `y${y}: contributionsCollection(from: "${y}-01-01T00:00:00Z", to: "${y}-12-31T23:59:59Z") {
    contributionCalendar { weeks { contributionDays { date weekday contributionCount contributionLevel } } } }`).join('\n');
  const history = (await gql(`query($login: String!) { user(login: $login) { ${calendar} } }`, { login: cfg.login })).user;
  const days = new Map();
  for (const y of Object.values(history)) {
    for (const d of y.contributionCalendar.weeks.flatMap((w) => w.contributionDays)) {
      if (d.date <= today) days.set(d.date, { date: d.date, weekday: d.weekday, count: d.contributionCount, level: Math.max(0, LEVELS.indexOf(d.contributionLevel)) });
    }
  }

  // team repositories listed in config.json count as missions too
  const team = [];
  for (const t of cfg.teamWork ?? []) {
    const [owner, name] = new URL(t.url).pathname.slice(1).split('/');
    const { repository } = await gql(`query($owner: String!, $name: String!) { repository(owner: $owner, name: $name) { ${REPO} } }`, { owner, name });
    if (repository) team.push(toRepo(repository));
  }

  const langs = new Map();
  for (const repo of u.owned.nodes) {
    for (const e of repo.languages.edges) {
      const cur = langs.get(e.node.name) ?? { name: e.node.name, color: e.node.color, size: 0 };
      cur.size += e.size;
      langs.set(e.node.name, cur);
    }
  }

  return {
    login: u.login,
    bio: u.bio,
    followers: u.followers.totalCount,
    repos: u.all.totalCount,
    stars: u.owned.nodes.reduce((n, r) => n + r.stargazerCount, 0),
    list: [...u.owned.nodes.map(toRepo).filter((r) => r.name.toLowerCase() !== cfg.login.toLowerCase()), ...team],
    languages: [...langs.values()],
    days: [...days.values()].sort((a, b) => a.date.localeCompare(b.date)),
  };
}

// ---------------- fixture ----------------
async function loadFixture() {
  const f = JSON.parse(await fs.readFile(path.join(ROOT, 'scripts/fixtures/sample.json'), 'utf8'));
  const rand = rng('days'), end = Date.parse(`${today}T00:00:00Z`);
  f.days = Array.from({ length: 430 }, (_, i) => {
    const d = new Date(end - (429 - i) * 864e5);
    const level = i < 297 ? (rand() < 0.35 ? 1 + Math.floor(rand() * 2) : 0) : 1 + Math.floor(rand() * 4);
    return { date: d.toISOString().slice(0, 10), weekday: d.getUTCDay(), count: level * 3, level };
  });
  return f;
}

// ---------------- numbers ----------------
function summarize(data) {
  const weeks = [];
  for (const d of data.days) {
    if (!weeks.length || d.weekday === 0) weeks.push([]);
    weeks.at(-1).push(d);
  }
  let best = 0, run = 0;
  for (const d of data.days) {
    run = d.count ? run + 1 : 0;
    best = Math.max(best, run);
  }
  // today may still be empty without breaking the streak
  const past = data.days.at(-1)?.count ? data.days : data.days.slice(0, -1);
  let streak = 0;
  for (let i = past.length - 1; i >= 0 && past[i].count; i--) streak++;

  const year = +today.slice(0, 4);
  const score = data.days.filter((d) => d.date.startsWith(`${year}-`)).reduce((n, d) => n + d.count, 0);
  const total = data.languages.reduce((n, l) => n + l.size, 0) || 1;
  const languages = [...data.languages].sort((a, b) => b.size - a.size).slice(0, 5).map((l) => ({ ...l, share: (l.size / total) * 100 }));
  const list = [...data.list].sort((a, b) => b.stars - a.stars || String(b.pushedAt).localeCompare(String(a.pushedAt))).slice(0, 6);
  return { ...data, weeks, best, streak, year, score, languages, list };
}

// ---------------- missions ----------------
// Hand-picked from config.json (projects + team work), in missionOrder. Only the first
// stage carries a screenshot: the one crisp preview in the detail panel.
async function loadMissions() {
  const all = [
    ...cfg.projects.map((p) => ({ ...p, url: p.demo?.url, link: p.demo?.label, crop: p.crop })),
    ...(cfg.teamWork ?? []).map((t) => ({ ...t, team: true })),
  ];
  const picked = cfg.missionOrder.map((n) => all.find((m) => m.name === n)).filter(Boolean);
  const first = picked[0];
  if (first?.crop) first.shot = await fs.readFile(path.join(ROOT, first.crop), 'base64');
  return picked;
}

// ---------------- readme ----------------
const img = (file, alt) => `<img src="assets/${file}.svg" width="100%" alt="${esc(alt)}">`;
const link = (label, url) => `<a href="${esc(url)}">${esc(label)}</a>`;

function readme(d, list) {
  return `<!-- Generated by scripts/generate.mjs. Edit config.json, not this file. -->
${img('hero', `${cfg.name}'s contribution grid: ${d.score} contributions in ${d.year}, ${d.streak} day streak, ${cfg.hud.shipped} projects shipped, ${cfg.hud.hackathons} hackathons`)}

<sub>The level is my real contribution grid; the ship eats every busy day.</sub>

${img('pilot', `${cfg.name}. ${cfg.tagline} ${cfg.bio || d.bio}`)}

${img('missions', `Missions: ${list.map((m) => `${m.name}. ${m.short} ${m.score} ${m.unit.toLowerCase()}.`).join(' ')} Current stage, ${list[0].name}. Objective: ${list[0].objective} Result: ${list[0].result}`)}

<p>${list.map((m) => link(`${m.name} · ${m.team ? 'code' : m.link.toLowerCase()}`, m.url)).join('  |  ')}</p>
<p><sub>More repos: ${d.list.map((r) => link(r.name, r.url)).join(' · ')}</sub></p>

${img('powerups', `Languages: ${d.languages.map((l) => `${l.name} ${Math.round(l.share)}%`).join(', ')}. Stack: ${cfg.stack.join(', ')}`)}

${img('achievements', `Achievements unlocked: ${cfg.practices.map((p) => `${p.title}. ${p.text}`).join(' ')}`)}

<p>${[link('GitHub', `https://github.com/${d.login}`), ...cfg.links.map((l) => link(l.label, l.url))].join(' · ')}</p>
`;
}

// ---------------- render ----------------
const d = summarize(FIXTURE ? await loadFixture() : await fetchGitHub());
const avatar = await fs.readFile(path.join(ROOT, 'art/avatar.webp'), 'base64');
const list = await loadMissions();

const files = {
  'assets/hero.svg': hero({ ...d, ...cfg.hud, avatar }),
  'assets/pilot.svg': pilot({ ...d, name: cfg.name, tagline: cfg.tagline, bio: cfg.bio || d.bio, city: cfg.city, avatar }),
  'assets/missions.svg': missions(list),
  'assets/powerups.svg': powerups(d.languages, cfg.stack),
  'assets/achievements.svg': achievements(cfg.practices),
  'README.md': readme(d, list),
};

await fs.mkdir(path.join(ROOT, 'assets'), { recursive: true });
for (const [rel, content] of Object.entries(files)) {
  await fs.writeFile(path.join(ROOT, rel), content);
  console.log(`wrote ${rel} (${content.length} bytes)`);
}
