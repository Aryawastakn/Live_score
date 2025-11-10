const matchesEl = document.getElementById('matches');
const statusEl = document.getElementById('status');
const metaBarEl = document.getElementById('metaBar');
const leagueSelect = document.getElementById('leagueSelect');
const sportSelect = document.getElementById('sportSelect');
const refreshBtn = document.getElementById('refreshBtn');
const autoRefreshToggle = document.getElementById('autoRefreshToggle');
const tabLive = document.getElementById('tabLive');
const tabScheduled = document.getElementById('tabScheduled');
const datePicker = document.getElementById('datePicker');
const onlyFavsToggle = document.getElementById('onlyFavs');
const teamSearchInput = document.getElementById('teamSearch');
const teamResultsEl = document.getElementById('teamResults');
const favoritesEl = document.getElementById('favorites');
const favMatchesEl = document.getElementById('favMatches');
const authUserEl = document.getElementById('authUser');
const btnSignIn = document.getElementById('btnSignIn');
const btnSignUp = document.getElementById('btnSignUp');
const btnLogout = document.getElementById('btnLogout');
const authModal = document.getElementById('authModal');
const authBackdrop = document.getElementById('authBackdrop');
const authClose = document.getElementById('authClose');
const authBody = document.getElementById('authBody');
const btnLeaguesAll = document.getElementById('btnLeaguesAll');
const btnLeaguesClear = document.getElementById('btnLeaguesClear');
const leagueSearchInput = document.getElementById('leagueSearch');
const btnToggleLeagues = document.getElementById('btnToggleLeagues');
const leaguePanel = document.getElementById('leaguePanel');

let autoTimer = null;
let currentTab = 'live';
let favorites = loadFavorites();
let currentUser = loadCurrentUser();
let currentSport = (sportSelect?.value || 'football');
let lastUpdatedAt = null;
let matchFavorites = loadMatchFavorites();

function loadFavorites() {
  try {
    const raw = localStorage.getItem('favTeams');
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}
function loadMatchFavorites() {
  try {
    const raw = localStorage.getItem('favMatches');
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}
function saveMatchFavorites() {
  localStorage.setItem('favMatches', JSON.stringify(matchFavorites));
}
function saveFavorites() {
  localStorage.setItem('favTeams', JSON.stringify(favorites));
}
function loadCurrentUser() {
  try {
    const token = localStorage.getItem('authToken');
    const userStr = localStorage.getItem('currentUser');
    if (token && userStr) {
      return JSON.parse(userStr);
    }
    return null;
  } catch { return null; }
}

function setCurrentUser(user, token) {
  currentUser = user;
  if (user && token) {
    localStorage.setItem('currentUser', JSON.stringify(user));
    localStorage.setItem('authToken', token);
  } else {
    localStorage.removeItem('currentUser');
    localStorage.removeItem('authToken');
    currentUser = null;
  }
  renderAuth();
}

function getAuthToken() {
  return localStorage.getItem('authToken');
}

function renderAuth() {
  if (!authUserEl) return;
  if (currentUser) {
    authUserEl.textContent = currentUser.email || currentUser.username || 'User';
    btnSignIn.style.display = 'none';
    btnSignUp.style.display = 'none';
    btnLogout.style.display = '';
  } else {
    authUserEl.textContent = '';
    btnSignIn.style.display = '';
    btnSignUp.style.display = '';
    btnLogout.style.display = 'none';
  }
}

async function handleSignup(email, password, username) {
  try {
    const response = await fetch('/signup', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: email.trim().toLowerCase(),
        password: password,
        username: username || email.trim().toLowerCase().split('@')[0]
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'Signup failed');
    }

    if (data.success && data.user && data.token) {
      setCurrentUser(data.user, data.token);
      closeAuth();
      return true;
    } else {
      throw new Error('Invalid response from server');
    }
  } catch (error) {
    console.error('Signup error:', error);
    alert(error.message || 'Signup failed. Please try again.');
    return false;
  }
}

async function handleLogin(email, username, password) {
  try {
    const response = await fetch('/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: email ? email.trim().toLowerCase() : undefined,
        username: username ? username.trim() : undefined,
        password: password
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'Login failed');
    }

    if (data.success && data.user && data.token) {
      setCurrentUser(data.user, data.token);
      closeAuth();
      return true;
    } else {
      throw new Error('Invalid response from server');
    }
  } catch (error) {
    console.error('Login error:', error);
    alert(error.message || 'Login failed. Please check your credentials.');
    return false;
  }
}

function openAuth(type) {
  authModal.setAttribute('aria-hidden', 'false');
  if (type === 'signin') {
    authBody.innerHTML = `
      <h3>Sign in</h3>
      <div class=\"status\" id=\"authStatus\">Use email or username + password</div>
      <input id=\"authEmail\" type=\"email\" placeholder=\"Email or Username\" style=\"width:100%;padding:8px;margin-top:8px;box-sizing:border-box;\"/>
      <input id=\"authPass\" type=\"password\" placeholder=\"Password\" style=\"width:100%;padding:8px;margin-top:8px;box-sizing:border-box;\"/>
      <button id=\"authSubmit\" style=\"margin-top:10px;width:100%;\">Sign in</button>
      <div id=\"authError\" style=\"color:red;margin-top:8px;display:none;\"></div>
    `;
    const submitBtn = document.getElementById('authSubmit');
    const statusEl = document.getElementById('authStatus');
    const errorEl = document.getElementById('authError');
    
    submitBtn.addEventListener('click', async () => {
      const emailOrUsername = document.getElementById('authEmail').value.trim();
      const pass = document.getElementById('authPass').value;
      
      if (!emailOrUsername || !pass) {
        errorEl.textContent = 'Please enter email/username and password';
        errorEl.style.display = 'block';
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Signing in...';
      statusEl.textContent = 'Connecting to server...';
      errorEl.style.display = 'none';

      // Try email first, then username
      const isEmail = emailOrUsername.includes('@');
      const success = await handleLogin(
        isEmail ? emailOrUsername : undefined,
        isEmail ? undefined : emailOrUsername,
        pass
      );

      submitBtn.disabled = false;
      submitBtn.textContent = 'Sign in';
      statusEl.textContent = 'Use email or username + password';

      if (!success) {
        errorEl.textContent = 'Invalid credentials. Please try again.';
        errorEl.style.display = 'block';
      }
    });

    // Allow Enter key to submit
    document.getElementById('authEmail').addEventListener('keypress', (e) => {
      if (e.key === 'Enter') document.getElementById('authPass').focus();
    });
    document.getElementById('authPass').addEventListener('keypress', async (e) => {
      if (e.key === 'Enter') submitBtn.click();
    });
  } else {
    authBody.innerHTML = `
      <h3>Sign up</h3>
      <div class=\"status\" id=\"authStatus\">Create an account (saved to database)</div>
      <input id=\"authUsername\" type=\"text\" placeholder=\"Username\" style=\"width:100%;padding:8px;margin-top:8px;box-sizing:border-box;\"/>
      <input id=\"authEmail\" type=\"email\" placeholder=\"Email\" style=\"width:100%;padding:8px;margin-top:8px;box-sizing:border-box;\"/>
      <input id=\"authPass\" type=\"password\" placeholder=\"Password\" style=\"width:100%;padding:8px;margin-top:8px;box-sizing:border-box;\"/>
      <button id=\"authSubmit\" style=\"margin-top:10px;width:100%;\">Create account</button>
      <div id=\"authError\" style=\"color:red;margin-top:8px;display:none;\"></div>
    `;
    const submitBtn = document.getElementById('authSubmit');
    const statusEl = document.getElementById('authStatus');
    const errorEl = document.getElementById('authError');
    
    submitBtn.addEventListener('click', async () => {
      const username = document.getElementById('authUsername').value.trim();
      const email = document.getElementById('authEmail').value.trim().toLowerCase();
      const pass = document.getElementById('authPass').value;
      
      if (!username || !email || !pass) {
        errorEl.textContent = 'Please enter username, email, and password';
        errorEl.style.display = 'block';
        return;
      }

      if (pass.length < 6) {
        errorEl.textContent = 'Password must be at least 6 characters';
        errorEl.style.display = 'block';
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Creating account...';
      statusEl.textContent = 'Saving to database...';
      errorEl.style.display = 'none';

      const success = await handleSignup(email, pass, username);

      submitBtn.disabled = false;
      submitBtn.textContent = 'Create account';
      statusEl.textContent = 'Create an account (saved to database)';

      if (!success) {
        // Error message is shown in handleSignup
      }
    });

    // Allow Enter key to submit
    document.getElementById('authUsername').addEventListener('keypress', (e) => {
      if (e.key === 'Enter') document.getElementById('authEmail').focus();
    });
    document.getElementById('authEmail').addEventListener('keypress', (e) => {
      if (e.key === 'Enter') document.getElementById('authPass').focus();
    });
    document.getElementById('authPass').addEventListener('keypress', async (e) => {
      if (e.key === 'Enter') submitBtn.click();
    });
  }
}

function closeAuth() { 
  authModal.setAttribute('aria-hidden', 'true');
  // Clear any error messages
  const errorEl = document.getElementById('authError');
  if (errorEl) errorEl.style.display = 'none';
}

btnSignIn?.addEventListener('click', () => openAuth('signin'));
btnSignUp?.addEventListener('click', () => openAuth('signup'));
btnLogout?.addEventListener('click', () => {
  setCurrentUser(null, null);
  alert('Logged out successfully');
});
authClose?.addEventListener('click', closeAuth);
authBackdrop?.addEventListener('click', closeAuth);

let searchOverlayTimer;
function showSearchResultsBelow() {
  if (!teamResultsEl) return;
  teamResultsEl.style.display = 'block';
  clearTimeout(searchOverlayTimer);
  searchOverlayTimer = setTimeout(() => { teamResultsEl.style.display = ''; }, 4000);
}

let favoritesBeforeAuth = [];
function maybeSyncFavsToUser() { }

async function fetchLeagues() {
  try {
    const res = await fetch(`/api/${currentSport}/leagues`);
    const data = await res.json();
    const entries = (data.response || []);

    const byCountry = new Map();
    for (const r of entries) {
      const l = r.league; const c = r.country;
      if (!l || !c) continue;
      const key = c.name || 'Other';
      if (!byCountry.has(key)) byCountry.set(key, []);
      byCountry.get(key).push({ id: l.id, name: l.name, type: l.type, country: c.name });
    }
    for (const [k, arr] of byCountry) { arr.sort((a,b) => a.name.localeCompare(b.name)); }
    const countriesSorted = [...byCountry.keys()].sort((a,b) => a.localeCompare(b));

    const prevSelected = Array.from(leagueSelect.selectedOptions || []).map(o => o.value);

    leagueSelect.innerHTML = '';
    const allOpt = document.createElement('option');
    allOpt.value = '';
    allOpt.textContent = 'All Leagues';
    leagueSelect.appendChild(allOpt);

    countriesSorted.forEach(country => {
      const og = document.createElement('optgroup');
      og.label = country;
      byCountry.get(country).forEach(l => {
        const opt = document.createElement('option');
        opt.value = String(l.id);
        opt.textContent = l.name;
        og.appendChild(opt);
      });
      leagueSelect.appendChild(og);
    });

    if (prevSelected.length) {
      Array.from(leagueSelect.options).forEach(o => { o.selected = prevSelected.includes(o.value); });
    }
  } catch (e) {
    console.warn('Failed to load leagues', e);
  }
}

function filterLeagueOptions(q) {
  const query = (q || '').toLowerCase();
  Array.from(leagueSelect.options).forEach((o, idx) => {
    if (idx === 0) return; // keep All option visible
    const text = o.textContent.toLowerCase();
    o.hidden = query && !text.includes(query);
  });
}

function getSelectedLeagues() {
  const options = Array.from(leagueSelect.options);
  const chosen = options.filter(o => o.selected && o.value).map(o => o.value);
  return chosen.length ? chosen : [];
}

function isFavoriteTeam(teamId) { return favorites.some(t => String(t.id) === String(teamId)); }
function isFavoriteMatch(matchId) { return matchFavorites.some(m => String(m.id) === String(matchId)); }

function filterByFavorites(fixtures) {
  if (!onlyFavsToggle?.checked) return fixtures;
  const favTeamSet = new Set(favorites.map(t => String(t.id)));
  const favMatchSet = new Set(matchFavorites.map(m => String(m.id)));
  return fixtures.filter(f => {
    const mid = String(f.fixture?.id || f?.game?.id || f?.id || '');
    const homeId = String(f.teams?.home?.id || '');
    const awayId = String(f.teams?.away?.id || '');
    return (mid && favMatchSet.has(mid)) || favTeamSet.has(homeId) || favTeamSet.has(awayId);
  });
}

function renderFavorites() {
  if (!favoritesEl) return;
  if (!favorites.length) { favoritesEl.innerHTML = '<div class="status">No favorites yet</div>'; return; }
  favoritesEl.innerHTML = favorites.map(t => `
    <div class=\"status\">
      <img src=\"${t.logo || ''}\" alt=\"\" style=\"width:16px;height:16px;vertical-align:middle;margin-right:6px;\"/>
      ${t.name}
      <button data-remove=\"${t.id}\" style=\"float:right;\">Remove</button>
    </div>
  `).join('');
  favoritesEl.querySelectorAll('button[data-remove]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-remove');
      favorites = favorites.filter(t => String(t.id) !== String(id));
      saveFavorites();
      renderFavorites();
      if (currentTab === 'live') loadLive(); else loadScheduled();
    });
  });
}

function renderFavoriteMatches() {
  if (!favMatchesEl) return;
  if (!matchFavorites.length) { favMatchesEl.innerHTML = '<div class="status">No favorite matches</div>'; return; }
  favMatchesEl.innerHTML = matchFavorites.map(m => `
    <div class=\"status fav-match\" data-mid=\"${m.id}\" data-sport=\"${m.sport || 'football'}\" style=\"cursor:pointer;\">
      <span>${m.label || m.id}</span>
      <button data-remove-match=\"${m.id}\" style=\"float:right;\">Remove</button>
    </div>
  `).join('');
  favMatchesEl.querySelectorAll('button[data-remove-match]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-remove-match');
      matchFavorites = matchFavorites.filter(x => String(x.id) !== String(id));
      saveMatchFavorites();
      renderFavoriteMatches();
      if (currentTab === 'live') loadLive(); else loadScheduled();
    });
  });
  favMatchesEl.querySelectorAll('.fav-match').forEach(row => {
    row.addEventListener('click', (e) => {
      if (e.target.closest('button')) return; // ignore clicks on remove button
      const id = row.getAttribute('data-mid');
      const sport = row.getAttribute('data-sport') || 'football';
      if (!id) return;
      if (sport === 'football') {
        window.location.href = `/details.html?id=${id}`;
      }
    });
  });
}

function renderMeta(count) {
  if (!metaBarEl) return;
  const leaguesSelected = getSelectedLeagues().length;
  const mode = currentTab === 'live' ? 'Live' : 'Scheduled';
  const timeStr = lastUpdatedAt ? new Date(lastUpdatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
  metaBarEl.innerHTML = `
    <span class="badge accent"><span class="${currentTab==='live' && count ? 'live-dot' : ''}"></span>${currentSport.toUpperCase()}</span>
    <span class="badge">${mode}: ${count || 0}</span>
    <span class="badge">Leagues: ${leaguesSelected || 'All'}</span>
    ${timeStr ? `<span class=\"badge\">Updated: ${timeStr}</span>` : ''}
  `;
}

function showSkeleton(n) {
  if (!matchesEl) return;
  const items = Array.from({ length: n }).map(() => `
    <article class=\"match-card skeleton\">
      <div class=\"line\" style=\"width:40%\"></div>
      <div class=\"block\"></div>
      <div class=\"line\" style=\"width:60%\"></div>
    </article>
  `).join('');
  matchesEl.innerHTML = items;
}

async function searchTeams(q) {
  if (!q || q.trim().length < 2) { teamResultsEl.textContent = ''; return; }
  teamResultsEl.textContent = 'Searching…';
  teamResultsEl.style.display = 'block';
  try {
    const res = await fetch(`/api/${currentSport}/teams?search=` + encodeURIComponent(q.trim()));
    if (!res.ok) {
      const text = await res.text();
      teamResultsEl.innerHTML = `<div class=\"status\">Search error: ${text || res.status}</div>`;
      return;
    }
    const data = await res.json();
    const teams = (data.response || []).map(r => r.team).filter(Boolean);
    if (!teams.length) { teamResultsEl.innerHTML = '<div class="status">No results</div>'; return; }
    teamResultsEl.innerHTML = teams.map(t => `
      <div class=\"status\">
        <img src=\"${t.logo || ''}\" alt=\"\" style=\"width:16px;height:16px;vertical-align:middle;margin-right:6px;\"/>
        ${t.name}
        <button data-add=\"${t.id}\" style=\"float:right;\">Add</button>
      </div>
    `).join('');
    teamResultsEl.querySelectorAll('button[data-add]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-add');
        const t = teams.find(x => String(x.id) === String(id));
        if (t && !isFavoriteTeam(t.id)) {
          favorites.push({ id: t.id, name: t.name, logo: t.logo });
          saveFavorites();
          renderFavorites();
        }
      });
    });
    showSearchResultsBelow();
  } catch (e) {
    teamResultsEl.innerHTML = `<div class=\"status\">Search failed: ${e?.message || ''}</div>`;
  }
}

function renderMatches(response) {
  const fixturesRaw = response.response || [];
  const fixtures = filterByFavorites(fixturesRaw);
  matchesEl.innerHTML = '';
  if (fixtures.length === 0) {
    matchesEl.innerHTML = `<div class=\"empty\">${currentTab === 'live' ? 'No live matches at the moment.' : 'No scheduled matches for this date.'}</div>`;
    return;
  }
  for (const f of fixtures) {
    const matchId = f.fixture?.id || f?.game?.id || f?.id;
    const leagueName = f.league?.name || f?.league?.country || 'League';
    const leagueRound = f.league?.round || f?.stage || '';
    const elapsed = f.fixture?.status?.elapsed ?? f?.status?.timer?.minutes ?? null;
    const long = f.fixture?.status?.long || f?.status?.long || f?.status?.description || '';
    const home = f.teams?.home || f?.home || f?.teams?.homeTeam || null;
    const away = f.teams?.away || f?.away || f?.teams?.awayTeam || null;
    const goalsHome = (f.goals?.home ?? f?.scores?.home?.total ?? f?.score?.home ?? 0);
    const goalsAway = (f.goals?.away ?? f?.scores?.away?.total ?? f?.score?.away ?? 0);
    const kickoffIso = f.fixture?.date || f?.date || f?.game?.date;
    const kickoff = kickoffIso ? new Date(kickoffIso) : null;

    const card = document.createElement('article');
    card.className = 'match-card clickable';
    card.innerHTML = `
      <div class=\"match-header\">
        <div class=\"league\">
          <span>${leagueName}</span>
          <span>·</span>
          <span>${leagueRound}</span>
        </div>
        <div style=\"display:flex;align-items:center;gap:8px;\">
          <button class=\"fav-btn ${isFavoriteMatch(matchId) ? 'active' : ''}\" data-mid=\"${matchId || ''}\" title=\"Favorite\">★</button>
          <div class=\"elapsed\">${currentTab === 'live' ? (elapsed ? `${elapsed}'` : '') : (kickoff ? kickoff.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'}) : '')}</div>
        </div>
      </div>
      <div class=\"teams\">
        <div class=\"team\">
          <img src=\"${home?.logo || ''}\" alt=\"${home?.name || 'Home'} logo\" />
          <span title=\"${home?.name || 'Home'}\">${home?.name || 'Home'}</span>
        </div>
        <div class=\"score\">${currentTab === 'live' ? `${goalsHome} - ${goalsAway}` : 'vs'}</div>
        <div class=\"team\" style=\"justify-content:end;\">
          <span title=\"${away?.name || 'Away'}\">${away?.name || 'Away'}</span>
          <img src=\"${away?.logo || ''}\" alt=\"${away?.name || 'Away'} logo\" />
        </div>
      </div>
      <div class=\"status-badge\">${currentTab === 'live' ? long : (kickoff ? kickoff.toLocaleDateString() : '')}</div>
    `;
    card.addEventListener('click', () => {
      if (currentSport !== 'football') return; // details page supports football only for now
      const id = matchId;
      if (id) {
        window.location.href = `/details.html?id=${id}`;
      }
    });
    matchesEl.appendChild(card);
  }

  // wire favorite buttons
  matchesEl.querySelectorAll('.fav-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const mid = btn.getAttribute('data-mid');
      if (!mid) return;
      if (isFavoriteMatch(mid)) {
        matchFavorites = matchFavorites.filter(m => String(m.id) !== String(mid));
        btn.classList.remove('active');
      } else {
        // Try to collect small summary
        try {
          const card = btn.closest('.match-card');
          const names = card ? Array.from(card.querySelectorAll('.team span')).map(s => s.textContent) : [];
          matchFavorites.push({ id: mid, label: names.length === 2 ? `${names[0]} vs ${names[1]}` : String(mid), sport: currentSport });
        } catch { matchFavorites.push({ id: mid, sport: currentSport }); }
        btn.classList.add('active');
      }
      saveMatchFavorites();
      renderFavoriteMatches();
      if (onlyFavsToggle?.checked) {
        // Re-render to apply filter instantly
        const rerender = { response: fixtures };
        renderMatches(rerender);
      }
    });
  });
}

async function loadLive() {
  const leagues = getSelectedLeagues();
  statusEl.textContent = 'Loading…';
  showSkeleton(6);
  try {
    let data;
    if (leagues.length <= 1) {
      const url = leagues.length === 1 ? `/api/${currentSport}/live?league=${encodeURIComponent(leagues[0])}` : `/api/${currentSport}/live`;
      const res = await fetch(url);
      data = await res.json();
    } else {
      const results = await Promise.all(
        leagues.map(l => fetch(`/api/${currentSport}/live?league=${encodeURIComponent(l)}`).then(r => r.json()).catch(() => ({ response: [] })))
      );
      const merged = { response: results.flatMap(r => r.response || []) };
      data = merged;
    }
    renderMatches(data);
    const count = (data.response || []).length;
    statusEl.textContent = count ? `${count} live matches` : 'No live matches';
    lastUpdatedAt = Date.now();
    renderMeta(count);
  } catch (e) {
    console.error(e);
    statusEl.textContent = 'Failed to load live matches';
    renderMeta(0);
  }
}

async function loadScheduled() {
  const leagues = getSelectedLeagues();
  const d = datePicker.value || new Date().toISOString().slice(0,10);
  statusEl.textContent = 'Loading…';
  showSkeleton(6);
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    if (leagues.length <= 1) {
      const qs = new URLSearchParams({ date: d, timezone: tz });
      if (leagues.length === 1) qs.set('league', leagues[0]);
      const res = await fetch(`/api/${currentSport}/scheduled?` + qs.toString());
      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || 'Request failed');
      }
      const data = await res.json();
      renderMatches(data);
      const count = (data.response || []).length;
      statusEl.textContent = count ? `${count} scheduled matches` : 'No scheduled matches';
      lastUpdatedAt = Date.now();
      renderMeta(count);
    } else {
      const results = await Promise.all(
        leagues.map(async (l) => {
          const qs = new URLSearchParams({ date: d, timezone: tz, league: l });
          const res = await fetch(`/api/${currentSport}/scheduled?` + qs.toString());
          return res.ok ? res.json() : { response: [] };
        })
      );
      const merged = { response: results.flatMap(r => (r.response || [])) };
      renderMatches(merged);
      const count = (merged.response || []).length;
      statusEl.textContent = count ? `${count} scheduled matches` : 'No scheduled matches';
      lastUpdatedAt = Date.now();
      renderMeta(count);
    }
  } catch (e) {
    console.error(e);
    statusEl.textContent = 'Failed to load scheduled matches';
    matchesEl.innerHTML = `<div class=\"status\">${(e && e.message) ? e.message : 'Error loading data'}</div>`;
    renderMeta(0);
  }
}

function startAutoRefresh() {
  if (autoTimer) clearInterval(autoTimer);
  if (autoRefreshToggle.checked) {
    autoTimer = setInterval(() => {
      if (currentTab === 'live') loadLive(); else loadScheduled();
    }, 30000);
  }
}

btnLeaguesAll?.addEventListener('click', () => {
  Array.from(leagueSelect.options).forEach(o => o.selected = (o.value === ''));
  currentTab === 'live' ? loadLive() : loadScheduled();
});
btnLeaguesClear?.addEventListener('click', () => {
  Array.from(leagueSelect.options).forEach(o => o.selected = false);
  currentTab === 'live' ? loadLive() : loadScheduled();
});
leagueSelect.addEventListener('change', () => {
  const allOption = leagueSelect.options[0];
  if (allOption && allOption.value === '') {
    const othersSelected = Array.from(leagueSelect.options).slice(1).some(o => o.selected);
    if (othersSelected) allOption.selected = false;
  }
  currentTab === 'live' ? loadLive() : loadScheduled();
});

// Toggle leagues popover
btnToggleLeagues?.addEventListener('click', (e) => {
  e.stopPropagation();
  const isHidden = leaguePanel.getAttribute('aria-hidden') !== 'false';
  leaguePanel.setAttribute('aria-hidden', isHidden ? 'false' : 'true');
});
document.addEventListener('click', (e) => {
  if (!leaguePanel) return;
  const within = leaguePanel.contains(e.target) || btnToggleLeagues?.contains(e.target);
  if (!within) leaguePanel.setAttribute('aria-hidden', 'true');
});

if (leagueSearchInput) {
  const debouncedLeague = (fn, ms) => { let t; return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); }; };
  leagueSearchInput.addEventListener('input', debouncedLeague((e) => filterLeagueOptions(e.target.value), 200));
}

refreshBtn.addEventListener('click', () => currentTab === 'live' ? loadLive() : loadScheduled());
autoRefreshToggle.addEventListener('change', startAutoRefresh);
onlyFavsToggle?.addEventListener('change', () => currentTab === 'live' ? loadLive() : loadScheduled());

const debounced = (fn, ms) => { let t; return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); }; };
if (teamSearchInput) { teamSearchInput.addEventListener('input', debounced((e) => searchTeams(e.target.value), 300)); }

// Verify token on page load
async function verifyAuth() {
  const token = getAuthToken();
  if (!token) {
    // Clear any stale user data
    setCurrentUser(null, null);
    return;
  }

  try {
    const response = await fetch('/api/me', {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      }
    });

    if (response.ok) {
      const data = await response.json();
      if (data.authenticated && data.user) {
        // Token is valid, user is authenticated
        setCurrentUser(data.user, token);
        return;
      }
    }
  } catch (error) {
    console.error('Auth verification failed:', error);
  }

  // Token is invalid or expired, clear it
  setCurrentUser(null, null);
}

// Clean up old localStorage data from previous version
function cleanupOldLocalStorage() {
  // Remove old usersDb if it exists (from previous local-only version)
  if (localStorage.getItem('usersDb')) {
    localStorage.removeItem('usersDb');
    console.log('Cleaned up old local storage data');
  }
}

// Initialize auth
cleanupOldLocalStorage();
verifyAuth(); // This will call renderAuth() via setCurrentUser()

tabLive?.addEventListener('click', () => {
  currentTab = 'live';
  tabLive.classList.add('active');
  tabScheduled.classList.remove('active');
  datePicker.style.display = 'none';
  loadLive();
  startAutoRefresh();
});

tabScheduled?.addEventListener('click', () => {
  currentTab = 'scheduled';
  tabScheduled.classList.add('active');
  tabLive.classList.remove('active');
  if (!datePicker.value) datePicker.valueAsDate = new Date();
  datePicker.style.display = '';
  loadScheduled();
  startAutoRefresh();
});

datePicker.addEventListener('change', () => loadScheduled());

sportSelect?.addEventListener('change', async () => {
  currentSport = sportSelect.value || 'football';
  await fetchLeagues();
  if (currentTab === 'live') await loadLive(); else await loadScheduled();
});

(async function init() {
  renderFavorites();
  renderFavoriteMatches();
  await fetchLeagues();
  await loadLive();
  startAutoRefresh();
})();


