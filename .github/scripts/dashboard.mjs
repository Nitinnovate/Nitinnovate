import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const user = 'Nitinnovate';
const dayMs = 86_400_000;
const xml = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const text = (x, y, value, size, fill = '#C9D1D9', extra = '') =>
  `<text x="${x}" y="${y}" fill="${fill}" font-size="${size}" ${extra}>${xml(value)}</text>`;
const number = value => value.toLocaleString('en-US');
const todayUTC = () => new Date().toISOString().slice(0, 10);

async function api(route, body) {
  const response = await fetch('https://api.github.com/' + route, {
    method: body ? 'POST' : 'GET',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: 'Bearer ' + process.env.GITHUB_TOKEN,
      'User-Agent': 'Nitinnovate-profile-dashboard',
      'Content-Type': 'application/json'
    },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(30_000)
  });
  if (!response.ok) throw new Error(`GitHub returned ${response.status} for ${route.split('?')[0]}`);
  const data = await response.json();
  if (data.errors?.length || data.incomplete_results) throw new Error('GitHub returned incomplete data');
  return data;
}

async function collect() {
  if (!process.env.GITHUB_TOKEN) throw new Error('GITHUB_TOKEN is required');
  const repos = [];
  for (let page = 1; ; page++) {
    const batch = await api(`users/${user}/repos?type=owner&per_page=100&page=${page}`);
    repos.push(...batch);
    if (batch.length < 100) break;
  }
  const original = repos.filter(repo => !repo.fork && !repo.private);
  const [commits, pulls, calendar] = await Promise.all([
    api(`search/commits?q=author%3A${user}&per_page=1`),
    api(`search/issues?q=author%3A${user}+type%3Apr+is%3Apublic&per_page=1`),
    api('graphql', { query: `query($login:String!) {
      user(login:$login) { contributionsCollection { contributionCalendar {
        weeks { contributionDays { date contributionCount } }
      } } }
    }`, variables: { login: user } })
  ]);
  const today = todayUTC();
  const days = calendar.data.user.contributionsCollection.contributionCalendar.weeks
    .flatMap(week => week.contributionDays).filter(day => day.date <= today)
    .sort((a,b) => a.date.localeCompare(b.date));
  if (!days.length) throw new Error('Empty contribution calendar');
  return {today, days, repos: original.length, commits: commits.total_count, pulls: pulls.total_count,
    stars: original.reduce((sum, repo) => sum + repo.stargazers_count, 0)};
}

function panel(width, height, title, description, content) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="t d">
<title id="t">${xml(title)}</title><desc id="d">${xml(description)}</desc>
<rect x=".5" y=".5" width="${width-1}" height="${height-1}" rx="14" fill="#0D1117" stroke="#344052"/>
<g font-family="Segoe UI,Arial,sans-serif">${content}</g></svg>\n`;
}

function overview(data) {
  const { days, today } = data;
  let i = days.length - 1;
  // Allow today to remain open until midnight UTC, then count continuous days backwards.
  const reference = Date.parse(today) - (days[i].date === today && days[i].contributionCount > 0 ? 0 : dayMs);
  while (i >= 0 && Date.parse(days[i].date) > reference) i--;
  let streak = 0;
  while (i >= 0 && Date.parse(days[i].date) === reference - streak * dayMs && days[i].contributionCount > 0) {
    streak++;
    i--;
  }
  const streakText = (streak && i < 0 ? '≥' : '') + streak;
  const cells = [[data.commits, 'Indexed commits'], [data.pulls,'Pull requests'], [data.stars,'Stars earned'],
    [data.repos,'Original repos'],[streakText,'Current streak · days'],[days.reduce((a,d)=>a+d.contributionCount,0),'Contributions · year']];
  let body = text(19,32,'GitHub overview',23,'#00D9FF','font-weight="650"');
  for (const [index,[value,label]] of cells.entries()) {
    const x = 19 + 134 * (index % 3), y = 81 + 70 * Math.floor(index / 3);
    body += text(x,y,number(value),30,'#F1F5FB','font-weight="650"') + text(x,y+21,label,12);
  }
  body += '<path d="M19 118h378" stroke="#344052"/>' + text(19,197,'GitHub public data  /  '+data.today,12,'#A9B9CA');
  return panel(416,211,'GitHub overview',cells.map(([v,l])=>l+' '+v).join(', '),body);
}

function activity(data) {
  const weeks = new Map();
  for (const day of data.days) {
    const date = new Date(day.date+'T00:00:00Z');
    date.setUTCDate(date.getUTCDate()-date.getUTCDay());
    const key = date.toISOString().slice(0,10);
    weeks.set(key,(weeks.get(key)||0)+day.contributionCount);
  }
  const values = [...weeks];
  const maximum = Math.max(1,...weeks.values());
  const top = maximum>4 ? Math.ceil(maximum/4)*4 : maximum;
  const x0=49, end=818, y0=153, h=87, step=(end-x0)/values.length;
  let body = text(19,32,'Contribution activity',23,'#00D9FF','font-weight="650"') +
    text(820,31,'WEEKLY TOTALS',12,'#BDC8D9','text-anchor="end" letter-spacing="1.5"');
  for (const v of [...new Set([0, Math.round(top/2),top])]) {
    const y = y0-h*v/top;
    body += `<path d="M${x0} ${y}H${end}" stroke="#2F3949" stroke-dasharray="3 5"/>` + text(x0-7,y+4,v,12,'#ABBDD1','text-anchor="end"');
  }
  body += '<defs><linearGradient id="bars" x2="0" y2="1"><stop stop-color="#00D9FF"/><stop offset="1" stop-color="#A855F7"/></linearGradient></defs>';
  let month = '';
  for(const [i,[date,count]] of values.entries()) {
    const x = x0+step*i, height=count*h/top;
    if (count) body += `<rect x="${(x+1).toFixed(2)}" y="${(y0-height).toFixed(2)}" width="${Math.max(1,step-3).toFixed(2)}" height="${height.toFixed(2)}" rx="1" fill="url(#bars)"><title>Week of ${date}: ${count}</title></rect>`;
    const mon = date.slice(0,7);
    if (mon !== month && (i===0 || i>2) && i<values.length-1) {
      body += text(x.toFixed(2),177,new Date(date+'T00:00:00Z').toLocaleString('en-US',{month:'short',timeZone:'UTC'}),12,'#B7C7D9');
    }
    month = mon;
  }
  return panel(840,194,'Contribution activity','Weekly contribution totals from '+data.days[0].date+' through '+data.days.at(-1).date,body);
}

export async function render(data, folder) {
  await mkdir(folder,{recursive:true});
  for (const [file,content] of Object.entries({'overview.svg':overview(data),'activity.svg':activity(data)})) {
    await writeFile(resolve(folder,file),content);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await render(await collect(), process.argv[2] || 'dist');
}
