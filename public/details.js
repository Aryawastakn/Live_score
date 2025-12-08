const qs = new URLSearchParams(location.search);
const id = qs.get('id');
const statusEl = document.getElementById('status');
const summaryEl = document.getElementById('summary');
const statsEl = document.getElementById('stats');
const lineupsEl = document.getElementById('lineups');
const playersEl = document.getElementById('players');
const eventsEl = document.getElementById('events');

const predictionsEl = document.getElementById('predictions');

let refreshTimer = null;

if (!id) {
  statusEl.textContent = 'Missing fixture id';
} else {
  loadAll();
}

function renderSummary(fix) {
  const f = (fix.response || [])[0];
  if (!f) { summaryEl.innerHTML = '<div class="status">No fixture data</div>'; return; }
  const home = f.teams?.home;
  const away = f.teams?.away;
  const goalsHome = f.goals?.home ?? '';
  const goalsAway = f.goals?.away ?? '';
  const long = f.fixture?.status?.long || '';
  const elapsed = f.fixture?.status?.elapsed;
  const league = f.league?.name || '';
  const round = f.league?.round || '';
  summaryEl.innerHTML = `
    <div class="match-header">
      <div class="league">
        <span>${league}</span>
        <span>·</span>
        <span>${round}</span>
      </div>
      <div class="elapsed">${elapsed ? `${elapsed}'` : long}</div>
    </div>
    <div class="teams">
      <div class="team">
        <img src="${home?.logo || ''}" alt="${home?.name || 'Home'}" />
        <span>${home?.name || 'Home'}</span>
      </div>
      <div class="score">${goalsHome} - ${goalsAway}</div>
      <div class="team" style="justify-content:end;">
        <span>${away?.name || 'Away'}</span>
        <img src="${away?.logo || ''}" alt="${away?.name || 'Away'}" />
      </div>
    </div>
  `;
}

function renderEvents(fix) {
  const f = (fix.response || [])[0];
  const events = f?.events || [];
  if (!events.length) { eventsEl.innerHTML = '<h3>Events</h3><div class="status">No events</div>'; return; }
  const items = events.map(ev => {
    const t = ev.time?.elapsed ? ev.time.elapsed + "'" : '';
    const team = ev.team?.name || '';
    const type = ev.detail || ev.type || '';
    const player = ev.player?.name || '';
    const assist = ev.assist?.name ? ` (assist: ${ev.assist.name})` : '';
    return `<div class=\"status\">${t} ${team} — ${type} ${player}${assist}</div>`;
  }).join('');
  eventsEl.innerHTML = '<h3>Events</h3>' + items;
}

function renderStatistics(stats) {
  const rows = stats.response || [];
  if (!rows.length) { statsEl.innerHTML = '<h3>Statistics</h3><div class="status">No statistics</div>'; return; }
  const home = rows.find(r => r.team?.id === rows[0]?.team?.id) ? rows[0] : rows[1];
  const away = rows[0] === home ? rows[1] : rows[0];
  const statsList = (home?.statistics || []).map((s, i) => {
    const type = s.type;
    const homeVal = s.value ?? 0;
    const awayVal = (away?.statistics?.[i]?.value) ?? 0;
    return { type, homeVal, awayVal };
  });
  statsEl.innerHTML = '<h3>Statistics</h3>' + statsList.map(s => `
    <div class="status">${s.type}: ${s.homeVal} — ${s.awayVal}</div>
  `).join('');
}

function renderLineups(lineups) {
  const data = lineups.response || [];
  if (!data.length) { lineupsEl.innerHTML = '<h3>Lineups</h3><div class="status">No lineups</div>'; return; }
  const [home, away] = data;
  function teamBlock(t) {
    const coach = t.coach?.name || '';
    const formation = t.formation || '';
    const start = (t.startXI || []).map(p => `${p.player?.number || ''}. ${p.player?.name || ''}`).join(', ');
    const subs = (t.substitutes || []).map(p => p.player?.name || '').join(', ');
    return `
      <div class="match-card" style="margin-top:8px;">
        <div class="status"><strong>${t.team?.name || ''}</strong> — ${formation} (Coach: ${coach})</div>
        <div class="status"><strong>Starting XI:</strong> ${start || 'N/A'}</div>
        <div class="status"><strong>Substitutes:</strong> ${subs || 'N/A'}</div>
      </div>
    `;
  }
  lineupsEl.innerHTML = '<h3>Lineups</h3>' + teamBlock(home) + teamBlock(away);
}

function renderPlayers(players) {
  const data = players.response || [];
  if (!data.length) { playersEl.innerHTML = '<h3>Players</h3><div class="status">No player stats</div>'; return; }
  const blocks = data.map(team => {
    const teamName = team.team?.name || '';
    const items = (team.players || []).map(p => {
      const name = p.player?.name || '';
      const pos = p.statistics?.[0]?.games?.position || '';
      const rating = p.statistics?.[0]?.games?.rating || '';
      const goals = p.statistics?.[0]?.goals?.total || 0;
      const shots = p.statistics?.[0]?.shots?.total || 0;
      const passes = p.statistics?.[0]?.passes?.total || 0;
      const tackles = p.statistics?.[0]?.tackles?.total || 0;
      return `<div class=\"status\">${name} (${pos}) — Rating: ${rating || '-'}, Goals: ${goals}, Shots: ${shots}, Passes: ${passes}, Tackles: ${tackles}</div>`;
    }).join('');
    return `<div class=\"match-card\" style=\"margin-top:8px;\"><div class=\"status\"><strong>${teamName}</strong></div>${items || '<div class=\"status\">No data</div>'}</div>`;
  }).join('');
  playersEl.innerHTML = '<h3>Players</h3>' + blocks;
}

function renderPredictions(predictions) {
  const data = predictions.response || [];
  if (!data.length) { predictionsEl.innerHTML = '<h3>Betting Probability</h3><div class="status">No predictions available</div>'; return; }
  const p = data[0];
  const percent = p.predictions?.percent || {};
  const advice = p.predictions?.advice || '';

  predictionsEl.innerHTML = `
      <h3>Betting Probability</h3>
      <div class="match-card" style="margin-top:8px;">
         <div class="status" style="font-size: 1.1em; color: #fff; margin-bottom: 10px;">${advice}</div>
         <div style="display: flex; justify-content: space-around; background: rgba(255,255,255,0.05); padding: 10px; border-radius: 8px;">
            <div style="text-align: center;">
                <div style="font-size: 0.9em; color: var(--muted);">Home</div>
                <div style="font-size: 1.2em; font-weight: bold; color: var(--success);">${percent.home || '-'}</div>
            </div>
            <div style="text-align: center;">
                <div style="font-size: 0.9em; color: var(--muted);">Draw</div>
                <div style="font-size: 1.2em; font-weight: bold; color: #ffd700;">${percent.draw || '-'}</div>
            </div>
            <div style="text-align: center;">
                <div style="font-size: 0.9em; color: var(--muted);">Away</div>
                <div style="font-size: 1.2em; font-weight: bold; color: var(--danger);">${percent.away || '-'}</div>
            </div>
         </div>
      </div>
    `;
}

async function safeFetchJson(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) {
      const text = await res.text();
      throw new Error(text || (res.status + ' ' + res.statusText));
    }
    return await res.json();
  } catch (e) {
    return { __error: e.message || 'Request failed' };
  }
}

async function loadAll() {
  statusEl.textContent = 'Loading…';

  const [fixture, statistics, lineups, players, predictions] = await Promise.all([
    safeFetchJson(`/api/fixture/${id}`),
    safeFetchJson(`/api/fixture/${id}/statistics`),
    safeFetchJson(`/api/fixture/${id}/lineups`),
    safeFetchJson(`/api/fixture/${id}/statistics`),
    safeFetchJson(`/api/fixture/${id}/lineups`),
    safeFetchJson(`/api/fixture/${id}/players`),
    safeFetchJson(`/api/fixture/${id}/predictions`)
  ]);

  if (fixture.__error) {
    summaryEl.innerHTML = `<div class=\"status\">Fixture error: ${fixture.__error}</div>`;
    eventsEl.innerHTML = `<h3>Events</h3><div class=\"status\">${fixture.__error}</div>`;
  } else {
    renderSummary(fixture);
    renderEvents(fixture);
  }

  if (statistics.__error) {
    statsEl.innerHTML = `<h3>Statistics</h3><div class=\"status\">${statistics.__error}</div>`;
  } else {
    renderStatistics(statistics);
  }

  if (lineups.__error) {
    lineupsEl.innerHTML = `<h3>Lineups</h3><div class=\"status\">${lineups.__error}</div>`;
  } else {
    renderLineups(lineups);
  }

  if (players.__error) {
    playersEl.innerHTML = `<h3>Players</h3><div class=\"status\">${players.__error}</div>`;
  } else {
    renderPlayers(players);
  }

  if (predictions.__error) {
    predictionsEl.innerHTML = `<h3>Predictions</h3><div class="status">${predictions.__error}</div>`;
  } else {
    renderPredictions(predictions);
  }

  // Auto-refresh every 30s while match is not finished
  try {
    const f = (fixture.response || [])[0];
    const short = f?.fixture?.status?.short || '';
    if (refreshTimer) clearInterval(refreshTimer);
    if (short && short !== 'FT' && short !== 'AET' && short !== 'PEN') {
      refreshTimer = setInterval(loadAll, 30000);
    }
  } catch { }

  statusEl.textContent = '';
}


