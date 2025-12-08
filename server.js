const path = require('path');
// reverted: no local persistence
const express = require('express');
const fetch = require('node-fetch');
const cors = require('cors');
require('dotenv').config();
// reverted: no database client

const app = express();
const PORT = process.env.PORT || 3000;
const API_BASE = 'https://v3.football.api-sports.io';
const API_KEY = process.env.API_FOOTBALL_KEY;
// reverted: no database uri

if (!API_KEY) {
  console.error('Missing API_FOOTBALL_KEY in .env');
}

app.use(cors());
app.use(express.json());
// Auth and DB
const { connectDatabase } = require('./config/db');
const authRoutes = require('./routes/auth');
const authMiddleware = require('./middleware/auth');
const { startMonitor } = require('./services/monitor');

app.use(express.static(path.join(__dirname, 'public')));

// Sport → Base URL map (API-Sports family)
const SPORT_BASES = {
  football: 'https://v3.football.api-sports.io',
  basketball: 'https://v1.basketball.api-sports.io',
  baseball: 'https://v1.baseball.api-sports.io',
  volleyball: 'https://v1.volleyball.api-sports.io',
  mma: 'https://v1.mma.api-sports.io'
};

// In-memory sports list initialized with user-requested items (deduplicated)
const sports = new Set([
  'football',
  'baseball',
  'basketball',
  'nba',
  'hockey',
  'volleyball',
  'mma'
]);

// Available sports offered (static list aligned with API offerings in use)
const availableSports = [
  'football',
  'basketball',
  'baseball',
  'hockey',
  'volleyball',
  'mma'
];

// Basic categories with grouping by type
const categories = [
  {
    key: 'team-sports',
    name: 'Team Sports',
    items: ['football', 'basketball', 'baseball', 'hockey', 'volleyball']
  },
  {
    key: 'combat-sports',
    name: 'Combat Sports',
    items: ['mma']
  }
];

// Auth routes
app.use('/', authRoutes);

// Example protected route
app.get('/api/me', authMiddleware, (req, res) => {
  res.json({ authenticated: true, user: req.user });
});

// Retrieve sports list
app.get('/api/sports', (req, res) => {
  try {
    res.json({ sports: Array.from(sports) });
  } catch (err) {
    res.status(500).json({ error: true, message: err.message });
  }
});

// Retrieve available sports (static list)
app.get('/api/sports/available', (req, res) => {
  try {
    res.json({ sports: availableSports });
  } catch (err) {
    res.status(500).json({ error: true, message: err.message });
  }
});

// Add sports (accepts body: { sports: string[] | string })
app.post('/api/sports', (req, res) => {
  try {
    const body = req.body || {};
    const incoming = Array.isArray(body.sports)
      ? body.sports
      : (typeof body.sports === 'string' ? [body.sports] : []);
    incoming
      .map(s => String(s || '').trim().toLowerCase())
      .filter(Boolean)
      .forEach(s => sports.add(s));
    res.json({ sports: Array.from(sports) });
  } catch (err) {
    res.status(500).json({ error: true, message: err.message });
  }
});

// Retrieve categories
app.get('/api/categories', (req, res) => {
  try {
    res.json({ categories });
  } catch (err) {
    res.status(500).json({ error: true, message: err.message });
  }
});

// reverted: removed auth and favorites persistence endpoints

// Add a category (accepts body: { key, name, items })
app.post('/api/categories', (req, res) => {
  try {
    const { key, name, items } = req.body || {};
    const categoryKey = String(key || '').trim().toLowerCase();
    const categoryName = String(name || '').trim() || categoryKey;
    const categoryItems = Array.isArray(items)
      ? items.map(s => String(s || '').trim().toLowerCase()).filter(Boolean)
      : [];

    if (!categoryKey) {
      return res.status(400).json({ error: true, message: 'key is required' });
    }

    const existingIdx = categories.findIndex(c => c.key === categoryKey);
    if (existingIdx >= 0) {
      const merged = new Set([...(categories[existingIdx].items || []), ...categoryItems]);
      categories[existingIdx] = { ...categories[existingIdx], name: categoryName || categories[existingIdx].name, items: Array.from(merged) };
      return res.json({ category: categories[existingIdx] });
    }

    const newCategory = { key: categoryKey, name: categoryName, items: Array.from(new Set(categoryItems)) };
    categories.push(newCategory);
    res.json({ category: newCategory });
  } catch (err) {
    res.status(500).json({ error: true, message: err.message });
  }
});

async function apiGet(endpoint, queryParams) {
  const url = new URL(API_BASE + endpoint);
  if (queryParams) {
    Object.entries(queryParams).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
    });
  }
  const res = await fetch(url.toString(), {
    headers: {
      'x-apisports-key': API_KEY
    }
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Upstream error ${res.status}: ${text}`);
  }
  return res.json();
}

async function apiGetSport(sport, endpoint, queryParams) {
  const base = SPORT_BASES[sport];
  if (!base) throw new Error(`Unsupported sport: ${sport}`);
  const url = new URL(base + endpoint);
  if (queryParams) {
    Object.entries(queryParams).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
    });
  }
  const res = await fetch(url.toString(), {
    headers: { 'x-apisports-key': API_KEY }
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Upstream error ${res.status}: ${text}`);
  }
  return res.json();
}

// Generic live endpoint for multiple sports
// GET /api/:sport/live?league=ID
app.get('/api/:sport/live', async (req, res) => {
  try {
    const sport = String(req.params.sport || '').toLowerCase();
    const { league } = req.query || {};
    const liveParam = { live: 'all' };
    const params = league ? { ...liveParam, league } : liveParam;

    // Endpoint path differs by sport
    const endpoint = sport === 'football' ? '/fixtures'
      : (sport === 'mma' ? '/fights' : '/games');

    const data = await apiGetSport(sport, endpoint, params);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: true, message: err.message });
  }
});

// Generic leagues endpoint
// GET /api/:sport/leagues
app.get('/api/:sport/leagues', async (req, res) => {
  try {
    const sport = String(req.params.sport || '').toLowerCase();
    const season = req.query.season || new Date().getFullYear();
    const data = await apiGetSport(sport, '/leagues', { season });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: true, message: err.message });
  }
});

// Generic scheduled endpoint by date and optional league
// GET /api/:sport/scheduled?date=YYYY-MM-DD&league=ID&timezone=Area/City
app.get('/api/:sport/scheduled', async (req, res) => {
  try {
    const sport = String(req.params.sport || '').toLowerCase();
    const { date, league, timezone } = req.query || {};
    const d = date || new Date().toISOString().slice(0, 10);
    const params = league ? { date: d, league } : { date: d };
    if (timezone) params.timezone = timezone;
    const endpoint = sport === 'football' ? '/fixtures'
      : (sport === 'mma' ? '/fights' : '/games');
    const data = await apiGetSport(sport, endpoint, params);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: true, message: err.message });
  }
});

// Generic teams search per sport
// GET /api/:sport/teams?search=NAME&league=ID
app.get('/api/:sport/teams', async (req, res) => {
  try {
    const sport = String(req.params.sport || '').toLowerCase();
    const { search, league } = req.query || {};
    const season = req.query.season || new Date().getFullYear();
    const params = { season };
    if (search) params.search = search;
    if (league) params.league = league;
    const data = await apiGetSport(sport, '/teams', params);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: true, message: err.message });
  }
});

// Teams search
app.get('/api/teams', async (req, res) => {
  try {
    const { search, league } = req.query;
    const season = req.query.season || new Date().getFullYear();
    const params = { season };
    if (search) params.search = search;
    if (league) params.league = league;
    const data = await apiGet('/teams', params);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: true, message: err.message });
  }
});

// Scheduled fixtures by date (YYYY-MM-DD) and optional league id
app.get('/api/scheduled', async (req, res) => {
  try {
    const { date, league, timezone } = req.query;
    const d = date || new Date().toISOString().slice(0, 10);
    const params = league ? { date: d, league } : { date: d };
    if (timezone) params.timezone = timezone;
    const data = await apiGet('/fixtures', params);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: true, message: err.message });
  }
});

// Leagues list (optional helper for filtering)
app.get('/api/leagues', async (req, res) => {
  try {
    const season = req.query.season || new Date().getFullYear();
    const data = await apiGet('/leagues', { season });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: true, message: err.message });
  }
});

// Live fixtures (optionally filter by league id: ?league=39)
app.get('/api/live', async (req, res) => {
  try {
    const { league } = req.query;
    const params = league ? { live: 'all', league } : { live: 'all' };
    const data = await apiGet('/fixtures', params);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: true, message: err.message });
  }
});

// Single fixture by id (optional detail view)
app.get('/api/fixture/:id', async (req, res) => {
  try {
    const data = await apiGet('/fixtures', { id: req.params.id });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: true, message: err.message });
  }
});


// Fixture predictions (betting probability)
app.get('/api/fixture/:id/predictions', async (req, res) => {
  try {
    const data = await apiGet('/predictions', { fixture: req.params.id });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: true, message: err.message });
  }
});

// Fixture statistics
app.get('/api/fixture/:id/statistics', async (req, res) => {
  try {
    const data = await apiGet('/fixtures/statistics', { fixture: req.params.id });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: true, message: err.message });
  }
});

// Fixture lineups
app.get('/api/fixture/:id/lineups', async (req, res) => {
  try {
    const data = await apiGet('/fixtures/lineups', { fixture: req.params.id });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: true, message: err.message });
  }
});

// Fixture players (with statistics)
app.get('/api/fixture/:id/players', async (req, res) => {
  try {
    const data = await apiGet('/fixtures/players', { fixture: req.params.id });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: true, message: err.message });
  }
});

// Combined: fixture details + statistics + lineups + players + events (from fixtures)
app.get('/api/fixture/:id/full', async (req, res) => {
  try {
    const fixtureId = req.params.id;
    const [fixture, statistics, lineups, players] = await Promise.all([
      apiGet('/fixtures', { id: fixtureId }),
      apiGet('/fixtures/statistics', { fixture: fixtureId }),
      apiGet('/fixtures/lineups', { fixture: fixtureId }),
      apiGet('/fixtures/players', { fixture: fixtureId })
    ]);
    res.json({ fixture, statistics, lineups, players });
  } catch (err) {
    res.status(500).json({ error: true, message: err.message });
  }
});

// Start server after DB connection
async function start() {
  try {
    if (!process.env.DATABASE_URL) {
      console.error('❌ DATABASE_URL is not set in environment variables');
      console.error('❌ Please set DATABASE_URL in your .env file');
      console.error('❌ Authentication features will not work without a database connection');
      process.exit(1);
    }

    // Connect to database - this is required for the app to work
    await connectDatabase();
    console.log('✓ Database connection established successfully');

    // Start background monitor
    startMonitor();
  } catch (err) {
    console.error('❌ Failed to connect to database:', err.message);
    console.error('❌ Please check your DATABASE_URL in .env file');
    console.error('❌ Make sure you have run: npm run prisma:generate && npm run prisma:push');
    console.error('❌ Server cannot start without database connection');
    process.exit(1);
  }

  app.listen(PORT, () => {
    console.log(`✓ Server running on http://localhost:${PORT}`);
    console.log('✓ Ready to accept requests');
  });
}

// Handle graceful shutdown
process.on('SIGINT', async () => {
  const { disconnectDatabase } = require('./config/db');
  await disconnectDatabase();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  const { disconnectDatabase } = require('./config/db');
  await disconnectDatabase();
  process.exit(0);
});

start();


