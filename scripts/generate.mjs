#!/usr/bin/env node
// Builds the SVG cards in assets/ and README.md from live GitHub data.
//   node scripts/generate.mjs            live (needs GH_TOKEN or GITHUB_TOKEN)
//   node scripts/generate.mjs --fixture --out <dir>  offline preview from made-up data
// If live data can't be fetched the script exits non-zero before writing anything,
// so the files already in the repo stay as they are.

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { terminal, button, heading, mission, missionLines, NARROW, PHONE, W, shooter, stack, practices } from './svg/terminal.mjs';
import { esc, rng } from './svg/util.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(await fs.readFile(path.join(ROOT, 'config.json'), 'utf8'));
const FIXTURE = process.argv.includes('--fixture');
const outArg = process.argv.indexOf('--out');
const OUT = outArg > 0 ? path.resolve(process.argv[outArg + 1] ?? '') : ROOT;
if (FIXTURE && OUT === ROOT) throw new Error('--fixture uses made-up numbers: add --out <dir> so it cannot overwrite the real profile.');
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
// Hand-picked from config.json (projects + team work), in missionOrder.
async function loadMissions() {
  const all = [
    ...cfg.projects.map((p) => ({ name: p.name, objective: p.objective, result: p.result, url: p.demo?.url, link: p.demo?.label, crop: p.crop })),
    ...(cfg.teamWork ?? []).map((t) => ({ name: t.name, objective: t.objective, result: t.result, url: t.url, team: true })),
  ];
  const order = cfg.missionOrder ?? all.map((m) => m.name);
  const picked = order.map((n) => all.find((m) => m.name === n)).filter(Boolean);
  for (const m of picked) if (m.crop) m.shot = await fs.readFile(path.join(ROOT, m.crop), 'base64');
  return picked;
}

// ---------------- cards ----------------
const d = summarize(FIXTURE ? await loadFixture() : await fetchGitHub());
const portrait = JSON.parse(await fs.readFile(path.join(ROOT, 'art/portrait.json'), 'utf8'));
const list = await loadMissions();
const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const bare = (url) => url.replace(/^(https?:\/\/|mailto:)/, '').replace(/\/$/, '');
const bio = cfg.bio || d.bio || '';

// the portfolio shows its domain; the rest show their label
const links = [...cfg.links, { label: 'GitHub', url: `https://github.com/${d.login}` }]
  .map((l, i) => ({ ...l, text: i === 0 ? bare(l.url) : l.label, file: l.url.startsWith('mailto:') ? 'link-email' : `link-${slug(l.label)}` }));

const SECTIONS = [
  { key: 'missions', title: 'Missions', note: `${list.length} projects` },
  { key: 'activity', title: 'Contribution activity', note: `@${d.login}` },
  { key: 'stack', title: 'Languages and stack', note: 'share of code in my public repos' },
  { key: 'practices', title: 'How I build', note: 'and the project that shows it' },
];

// "building" follows the most recently pushed public repo (team repos from config.json count too).
// config.json's nowPlaying is only the fallback for offline previews and empty accounts.
const building = [...d.list].filter((r) => r.pushedAt).sort((a, b) => b.pushedAt.localeCompare(a.pushedAt))[0]?.name ?? cfg.nowPlaying;
const small = list.slice(1); // the half-width cards share one height, per width
const lines = { [NARROW]: missionLines(small, NARROW), [PHONE]: missionLines(small, PHONE) };
const readout = {
  ...d, ...cfg.hud, name: cfg.name, bio, nowPlaying: building, city: cfg.city, today, portrait,
  web: bare(cfg.links[0].url), sections: SECTIONS.map((s) => s.key),
};

// full-width cards, drawn again at phone width as `<name>-phone`
const full = {
  terminal: (w) => terminal(readout, w),
  ...Object.fromEntries(SECTIONS.map((s) => [`section-${s.key}`, (w) => heading(s.title, s.note, w)])),
  [`mission-${slug(list[0].name)}`]: (w) => mission(list[0], 0, w),
  activity: (w) => shooter(d, w),
  stack: (w) => stack(d.languages, cfg.stack, w),
  practices: (w) => practices(cfg.practices, w),
};
const svg = {
  ...Object.fromEntries(Object.entries(full).flatMap(([n, draw]) => [[n, draw(W)], [`${n}-phone`, draw(PHONE)]])),
  ...Object.fromEntries(small.flatMap((m, i) => [[`mission-${slug(m.name)}`, mission(m, i + 1, NARROW, lines[NARROW])], [`mission-${slug(m.name)}-phone`, mission(m, i + 1, PHONE, lines[PHONE])]])),
  ...Object.fromEntries(links.map((l, i) => [l.file, button(l.text, i === 0)])),
};

// ---------------- readme ----------------
// Each card already describes itself in its aria-label; the README repeats it as alt text.
const altOf = (name) => svg[name].match(/aria-label="([^"]*)"/)[1];
const img = (name, attrs) => `<img src="assets/${name}.svg" ${attrs} alt="${altOf(name)}">`;
const wide = (name) => `<picture><source media="(max-width: 600px)" srcset="assets/${name}-phone.svg">${img(name, 'width="100%"')}</picture>`;
const link = (inner, url) => `<a href="${esc(url)}">${inner}</a>`;

const readme = `<!-- Generated by scripts/generate.mjs. Edit config.json, not this file. -->
<p>${wide('terminal')}</p>

<p>${links.map((l) => link(img(l.file, 'height="52"'), l.url)).join('\n')}</p>

<h3>${wide('section-missions')}</h3>

<p>${link(wide(`mission-${slug(list[0].name)}`), list[0].url)}</p>

<p>${small.map((m) => link(`<picture><source media="(max-width: 600px)" srcset="assets/mission-${slug(m.name)}-phone.svg">${img(`mission-${slug(m.name)}`, `width="${NARROW}"`)}</picture>`, m.url)).join('\n')}</p>

<p><sub>More repos: ${d.list.map((r) => link(esc(r.name), r.url)).join(' · ')}</sub></p>
${SECTIONS.slice(1).map((s) => `
<h3>${wide(`section-${s.key}`)}</h3>

<p>${wide(s.key)}</p>
`).join('')}`;

// ---------------- write ----------------
const files = { ...Object.fromEntries(Object.entries(svg).map(([n, s]) => [`assets/${n}.svg`, s])), 'README.md': readme };
await fs.mkdir(path.join(OUT, 'assets'), { recursive: true });
for (const [rel, content] of Object.entries(files)) {
  await fs.writeFile(path.join(OUT, rel), content);
  console.log(`wrote ${rel} (${content.length} bytes)`);
}
// cards that no longer exist (a renamed project, an older design)
if (OUT === ROOT) {
  for (const f of await fs.readdir(path.join(ROOT, 'assets'))) {
    if (f.endsWith('.svg') && !files[`assets/${f}`]) { await fs.rm(path.join(ROOT, 'assets', f)); console.log(`removed assets/${f}`); }
  }
}
