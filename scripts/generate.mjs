#!/usr/bin/env node
// Builds the animated SVGs in assets/ and README.md from live GitHub + weather data.
//   node scripts/generate.mjs            live (needs GH_TOKEN or GITHUB_TOKEN)
//   node scripts/generate.mjs --fixture  offline, from scripts/fixtures/sample.json
// If live data can't be fetched the script exits non-zero before writing anything,
// so the SVGs already in the repo stay as they are.

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { scene } from './svg/scene.mjs';
import { heading } from './svg/cards.mjs';
import { esc } from './svg/util.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(await fs.readFile(path.join(ROOT, 'config.json'), 'utf8'));
const FIXTURE = process.argv.includes('--fixture');
// Fixture-only preview overrides: --weather=clear|cloudy|rain|storm and --day.
const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1];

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

async function fetchGitHub() {
  const data = await gql(`
    query($login: String!) {
      user(login: $login) {
        login
        owned: repositories(first: 100, ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false) {
          nodes { languages(first: 8, orderBy: {field: SIZE, direction: DESC}) { edges { size node { name color } } } }
        }
        recent: repositories(first: 6, ownerAffiliations: OWNER, privacy: PUBLIC, orderBy: {field: PUSHED_AT, direction: DESC}) {
          nodes { defaultBranchRef { target { ... on Commit {
            history(first: 3) { nodes { abbreviatedOid messageHeadline committedDate author { user { login } } } }
          } } } }
        }
      }
    }`, { login: cfg.login });

  const u = data.user;
  if (!u) throw new Error(`GitHub user ${cfg.login} not found`);

  const langs = new Map();
  for (const repo of u.owned.nodes) {
    for (const e of repo.languages.edges) {
      const cur = langs.get(e.node.name) ?? { name: e.node.name, color: e.node.color, size: 0 };
      cur.size += e.size;
      langs.set(e.node.name, cur);
    }
  }

  const login = u.login.toLowerCase();
  const commits = u.recent.nodes
    .flatMap((r) => r.defaultBranchRef?.target?.history?.nodes ?? [])
    .filter((c) => !c.author?.user || c.author.user.login.toLowerCase() === login)
    .sort((a, b) => b.committedDate.localeCompare(a.committedDate));

  return {
    commitsRecent: commits.slice(0, 3).map((c) => ({ oid: c.abbreviatedOid, msg: c.messageHeadline })),
    languages: [...langs.values()].sort((a, b) => b.size - a.size).slice(0, 7),
  };
}

// ---------------- fixture ----------------
async function loadFixture() {
  const f = JSON.parse(await fs.readFile(path.join(ROOT, 'scripts/fixtures/sample.json'), 'utf8'));
  const weather = { ...f.weather };
  if (arg('weather')) Object.assign(weather, { kind: arg('weather'), label: arg('weather') === 'storm' ? 'thunderstorm' : arg('weather') });
  if (process.argv.includes('--day')) weather.isDay = true;
  return { ...f, weather, commitsRecent: f.commits_recent };
}

// ---------------- render ----------------
// Order: banner, positioning and links, projects, how I build, stack.
const section = (file, title) => `<img src="assets/${file}.svg" width="100%" alt="${title}">`;

function readme() {
  const links = cfg.links.map((l) => `<a href="${esc(l.url)}">${esc(l.label)}</a>`).join(' · ');
  const project = (p) => {
    const repo = `https://github.com/Tways-study/${p.name}`;
    return `<tr>
<td width="42%" valign="top"><a href="${p.demo.url}"><img src="${p.shot}" width="100%" alt="Screenshot of ${esc(p.name)}"></a></td>
<td valign="top">
<h3>${esc(p.name)}</h3>
<p>${esc(p.summary)}</p>
${p.role ? `<p><b>My role:</b> ${esc(p.role)}</p>\n` : ''}<p><b>Outcome:</b> ${esc(p.outcome)}</p>
<p><a href="${p.demo.url}">${esc(p.demo.label)}</a> · <a href="${repo}">Code</a></p>
</td>
</tr>`;
  };
  return `<!-- Generated by scripts/generate.mjs. Edit config.json, not this file. -->
<div align="center">

<img src="assets/scene.svg" width="100%" alt="A pixel-art jeepney with ${cfg.signName} on its roof sign driving through ${cfg.city}, with live weather in the sky, the local time, recent commits on its route board, and a cat riding on the roof.">

<p><b>${esc(cfg.positioning)}</b></p>

<p>${links}</p>

</div>

${section('heading-projects', 'Projects')}

<table>
${cfg.projects.map(project).join('\n')}
</table>

${(cfg.teamWork ?? []).map((t) => `<p><b>Also: <a href="${t.url}">${esc(t.name)}</a></b>, ${esc(t.summary)}. ${esc(t.role)}</p>`).join('\n')}

${section('heading-build', 'How I build and verify')}

${cfg.practices.map((p) => `- **${p.title}.** ${p.text}`).join('\n')}

${section('heading-stack', 'Stack')}

${cfg.stack.map((t) => '<code>' + esc(t) + '</code>').join(' · ')}
`;
}

const base = FIXTURE ? await loadFixture() : await fetchGitHub();
const weather = FIXTURE ? base.weather : await fetchWeather();
const clock = FIXTURE ? base.clock : localClock();

const files = {
  'assets/scene.svg': scene({ weather, clock, commits: base.commitsRecent, languages: base.languages, displayName: cfg.signName, city: cfg.city.replace(/ City$/, '') }),
  'assets/heading-projects.svg': heading('Projects'),
  'assets/heading-build.svg': heading('How I build'),
  'assets/heading-stack.svg': heading('Stack'),
  'README.md': readme(),
};

await fs.mkdir(path.join(ROOT, 'assets'), { recursive: true });
for (const [rel, content] of Object.entries(files)) {
  await fs.writeFile(path.join(ROOT, rel), content);
  console.log(`wrote ${rel} (${content.length} bytes)`);
}
