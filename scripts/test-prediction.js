require('dotenv').config();
const fetch = require('node-fetch');

const API_BASE = 'https://v3.football.api-sports.io';
const API_KEY = process.env.API_FOOTBALL_KEY;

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

async function getPredictions(fixtureId) {
    try {
        console.log(`Fetching predictions for fixture ${fixtureId}...`);
        const response = await apiGet('/predictions', { fixture: fixtureId });
        if (response.response && response.response.length > 0) {
            return response.response[0];
        } else {
            console.log('No predictions found (response header ok, but empty data).');
        }
    } catch (err) {
        console.error(`Failed to fetch predictions for fixture ${fixtureId}:`, err.message);
    }
    return null;
}

async function test() {
    // 1. Get a live or recent fixture to test with
    console.log('Getting a fixture to test...');
    const matchRes = await apiGet('/fixtures', { live: 'all' });
    let fixtureId;

    if (matchRes.response && matchRes.response.length > 0) {
        fixtureId = matchRes.response[0].fixture.id;
        console.log(`Found live fixture: ${fixtureId} (${matchRes.response[0].teams.home.name} vs ${matchRes.response[0].teams.away.name})`);
    } else {
        // Fallback to a recent finished match if no live games (just for API test)
        // Last 10 results? Or just specific one if I knew it.
        // Let's try to get one from scheduled if live is empty, or just yesterday.
        console.log('No live games. Fetching a recent match...');
        /*
           We'll just pick a random recent ID if we can't find one. 
           Actually, let's try getting fixtures for today.
        */
        const today = new Date().toISOString().split('T')[0];
        const fixtRes = await apiGet('/fixtures', { date: today });
        if (fixtRes.response && fixtRes.response.length > 0) {
            fixtureId = fixtRes.response[0].fixture.id;
            console.log(`Found fixture from today: ${fixtureId}`);
        } else {
            console.log('No fixtures found today either. Test might fail to find a valid ID.');
            return;
        }
    }

    // 2. Test getPredictions
    const prediction = await getPredictions(fixtureId);
    console.log('Prediction result:', JSON.stringify(prediction, null, 2));
}

test();
