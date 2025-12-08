const fetch = require('node-fetch');

async function testEndpoint() {
    // 1. Get a fixture ID
    const fixturesRes = await fetch('http://localhost:3000/api/live');
    const fixtures = await fixturesRes.json();

    let fixtureId;
    if (fixtures.response && fixtures.response.length > 0) {
        fixtureId = fixtures.response[0].fixture.id;
        console.log(`Testing with live fixture: ${fixtureId}`);
    } else {
        // Try scheduled
        const schedRes = await fetch('http://localhost:3000/api/scheduled');
        const sched = await schedRes.json();
        if (sched.response && sched.response.length > 0) {
            fixtureId = sched.response[0].fixture.id;
            console.log(`Testing with scheduled fixture: ${fixtureId}`);
        } else {
            console.log('No fixtures found to test.');
            return;
        }
    }

    // 2. Fetch predictions
    const predUrl = `http://localhost:3000/api/fixture/${fixtureId}/predictions`;
    console.log(`Fetching ${predUrl}...`);
    try {
        const res = await fetch(predUrl);
        if (!res.ok) {
            console.error(`Error: ${res.status} ${res.statusText}`);
            const text = await res.text();
            console.error(text);
            return;
        }
        const data = await res.json();
        console.log('Prediction data received:', JSON.stringify(data).substring(0, 200) + '...');
        if (data.response) {
            console.log('Valid response structure.');
        } else {
            console.error('Invalid response structure');
        }
    } catch (e) {
        console.error('Fetch failed:', e.message);
    }
}

testEndpoint();
