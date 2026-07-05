// patch-bundle.js — Run with: node patch-bundle.js
const fs = require('fs');
const path = require('path');

const bundlePath = path.join(__dirname, 'notova-frontend', 'out', '_next', 'static', 'chunks', '0xh4_70x3s-4-.js');

if (!fs.existsSync(bundlePath)) {
    console.error('Bundle not found:', bundlePath);
    process.exit(1);
}

let content = fs.readFileSync(bundlePath, 'utf8');

const replacements = [
    ['Failed to connect to backend. Is the Python server running?', 'Gemini API error. Check your API key in extension settings.'],
    ['Something went wrong. Check server status.', 'Something went wrong. Please try again.'],
    ['Error starting new chat. Is the backend running?', 'Error starting new chat. Check local database.'],
];

let count = 0;
for (const [from, to] of replacements) {
    if (content.includes(from)) {
        content = content.replace(from, to);
        count++;
        console.log(`✅ Replaced: "${from}" → "${to}"`);
    } else {
        console.log(`⚠️  Not found: "${from}"`);
    }
}

fs.writeFileSync(bundlePath, content, 'utf8');
console.log(`\nDone! ${count} replacements made.`);
