const fetch = require('node-fetch');
const { prisma } = require('../config/db');
const { sendGoalNotification } = require('./email');

const API_BASE = 'https://v3.football.api-sports.io';
const API_KEY = process.env.API_FOOTBALL_KEY;

// Cache to store known goals to avoid duplicates
// Key: fixtureId, Value: Set of goal event timestamps or identifiers
const knownEvents = new Map();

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
        const response = await apiGet('/predictions', { fixture: fixtureId });
        if (response.response && response.response.length > 0) {
            return response.response[0];
        }
    } catch (err) {
        console.error(`Failed to fetch predictions for fixture ${fixtureId}:`, err.message);
    }
    return null;
}

async function checkLiveMatches() {
    try {
        console.log('... Checking for live goals ...');

        // 1. Get live fixtures
        // We only care about football for now as per requirements
        const response = await apiGet('/fixtures', { live: 'all' });
        const fixtures = response.response || [];

        if (fixtures.length === 0) {
            // Cleanup cache for finished games if needed, or just let it grow (it's small enough for a demo)
            return;
        }

        // 2. Get registered users
        const users = await prisma.user.findMany({
            where: { email: { not: '' } } // Basic filter
        });

        if (users.length === 0) return;

        // 3. Process each fixture
        for (const fixtureData of fixtures) {
            const { fixture, teams, goals, events: fixtureEvents } = fixtureData;

            // If there are no events in the API response yet, skip
            if (!fixtureEvents || fixtureEvents.length === 0) continue;

            if (!knownEvents.has(fixture.id)) {
                knownEvents.set(fixture.id, new Set());
            }

            const processedEvents = knownEvents.get(fixture.id);

            // Filter for GOAL events
            const goalEvents = fixtureEvents.filter(e => e.type === 'Goal');

            for (const event of goalEvents) {
                // Unique ID for the event: time + player + team
                const eventId = `${event.time.elapsed}-${event.team.id}-${event.player.id || 'unknown'}`;

                if (!processedEvents.has(eventId)) {
                    console.log(`NEW GOAL DETECTED: ${teams.home.name} vs ${teams.away.name}`);

                    // Add to processed
                    processedEvents.add(eventId);

                    // Fetch predictions/odds
                    const prediction = await getPredictions(fixture.id);

                    // Send notification
                    await sendGoalNotification(users, fixtureData, event, prediction);
                }
            }
        }

    } catch (err) {
        console.error('Error in monitor service:', err.message);
    }
}

let intervalId = null;

function startMonitor() {
    if (intervalId) return;
    console.log('✓ Starting Live Score Monitor...');
    // Check every 60 seconds
    intervalId = setInterval(checkLiveMatches, 60000);
    // Run once immediately
    checkLiveMatches();
}

function stopMonitor() {
    if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
        console.log('Monitor stopped.');
    }
}

module.exports = { startMonitor, stopMonitor };
