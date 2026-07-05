const fs = require('fs');
const path = require('path');

const outDir = path.join(__dirname, 'out');
const indexPath = path.join(outDir, 'index.html');

if (!fs.existsSync(indexPath)) {
    console.error('index.html not found in out/ directory. Run npm run build first.');
    process.exit(1);
}

let html = fs.readFileSync(indexPath, 'utf8');

console.log('Extracting inline scripts for Chrome Extension MV3 compliance...');

let scriptCounter = 0;
// Regex to match <script>...</script> tags that DON'T have a src attribute
const scriptRegex = /<script\b[^>]*>([\s\S]*?)<\/script>/g;

const newHtml = html.replace(scriptRegex, (match, content) => {
    // If it already has a src or is just a structural tag, keep it
    if (match.includes(' src=') || match.includes(' src="') || !content.trim()) {
        return match;
    }

    const fileName = `inline-script-${scriptCounter++}.js`;
    const filePath = path.join(outDir, fileName);

    fs.writeFileSync(filePath, content);
    console.log(`  - Extracted to ${fileName}`);

    return `<script src="./${fileName}"></script>`;
});

fs.writeFileSync(indexPath, newHtml);
console.log(`Done! Extracted ${scriptCounter} scripts. index.html updated.`);
