# Notova AI

**Your private, local-first AI study assistant for Canvas LMS**

Notova AI is a Chrome extension that helps students study smarter by integrating AI-powered tools directly into Canvas. Get instant answers about your course materials, generate flashcards, create mindmaps, and build study guides—all while keeping your data private and local.

![Version](https://img.shields.io/badge/version-2.1-blue)
![Manifest](https://img.shields.io/badge/manifest-v3-green)
![License](https://img.shields.io/badge/license-Apache%202.0-orange)

---

## Features

### AI Chat
Ask questions about your course materials and get instant, context-aware answers powered by Google Gemini. Your chat history is stored locally—nothing leaves your device.

### Flashcards
Generate study cards automatically from your synced course content. Customize, edit, and save decks for later review.

### Mindmaps
Create visual knowledge maps that help you understand connections between concepts. Export and save for studying.

### Study Guides
Generate comprehensive, structured study guides from any topic. Includes key concepts, exam focus areas, and common mistakes.

### Question Snipping
Screenshot any question from AP Classroom or other platforms, and Notova will extract the text and generate a targeted study guide using your Canvas materials.

### To-Do List
Keep track of assignments, deadlines, and study tasks with a built-in task manager.

---

## Installation

### Prerequisites

- **Node.js** v18+ and npm
- **Chrome** or **Chromium-based browser** (Edge, Brave)
- **Gemini API Key** (free from [Google AI Studio](https://aistudio.google.com/apikey))
- **Canvas LMS account** (your school must use Canvas)

### Step 1: Clone the Repository

```bash
git clone https://github.com/yourusername/notova.git
cd notova
```

### Step 2: Install Dependencies

```bash
cd notova-frontend
npm install
```

### Step 3: Build the Extension

```bash
npm run build
```

This will compile the React frontend and output to `notova-frontend/out/`.

### Step 4: Load in Chrome

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable **Developer Mode** (toggle in top-right corner)
3. Click **Load unpacked**
4. Select the `notova` folder (the root directory with `manifest.json`)
5. The extension icon should appear in your toolbar

### Step 5: Configure API Key

1. Click the Notova extension icon to open the side panel
2. Click the **Key icon** in the header
3. Paste your Gemini API key
4. Click **Save**

### Step 6: Sync Your Courses

1. Navigate to your Canvas course in Chrome
2. Click the **Modules** dropdown (folder icon) in Notova
3. Click **Sync All** or sync individual modules
4. Wait for sync to complete (materials are stored locally)

---

## Optional: Google Docs/Slides Export Setup

Notova can export study guides and presentations to Google Docs and Slides. This requires setting up your own Google Apps Script web app (takes ~5 minutes).

### Why Set This Up?

- Export study guides as formatted Google Docs
- Generate presentation slides automatically
- Share materials with classmates
- All exports are created in **your** Google Drive

### Setup Instructions

#### Step 1: Create Google Apps Script Project

1. Go to [script.google.com](https://script.google.com/)
2. Click **New Project**
3. Delete the default `Code.gs` file

#### Step 2: Deploy Google Docs Builder

1. Click **Files** → **+** → **Script file**
2. Name it `google_docs_builder`
3. Copy the contents of [`google_docs_builder.gs`](./google_docs_builder.gs) from this repo
4. Paste into the Apps Script editor
5. Click **Deploy** → **New deployment**
6. Click **Select type** → **Web app**
7. Configure:
   - **Description**: `Notova Docs Builder`
   - **Execute as**: `Me`
   - **Who has access**: `Anyone` (the script uses token auth)
8. Click **Deploy**
9. **Copy the Web App URL** (save it for later)

#### Step 3: Deploy Google Slides Builder

1. Click **Files** → **+** → **Script file**
2. Name it `google_slides_builder`
3. Copy the contents of [`google_slides_builder.gs`](./google_slides_builder.gs) from this repo
4. Paste into the Apps Script editor
5. Click **Deploy** → **New deployment**
6. Click **Select type** → **Web app**
7. Configure:
   - **Description**: `Notova Slides Builder`
   - **Execute as**: `Me`
   - **Who has access**: `Anyone`
8. Click **Deploy**
9. **Copy the Web App URL** (save it for later)

#### Step 4: Set Authentication Token

**For each script (Docs and Slides):**

1. Click **Project Settings** (gear icon ⚙️)
2. Scroll to **Script Properties**
3. Click **Add user property**
4. Add:
   - **Property**: `AUTH_TOKEN`
   - **Value**: Generate a secure random token (e.g., use a password generator or run in browser console: `crypto.randomUUID()`)
5. Click **Save**

> ⚠️ **Important**: Use the **same token** for both scripts. You'll need to enter this token in Notova settings.

#### Step 5: Configure Notova

1. Open the Notova extension
2. Click the **Settings icon** (⚙️)
3. Scroll to **Google Integration**
4. Enter:
   - **Docs Web App URL**: Your Docs builder URL
   - **Slides Web App URL**: Your Slides builder URL
   - **Auth Token**: The token you created above
5. Click **Save**

### Privacy Notes

- The scripts run entirely in **your** Google account
- Documents are created in **your** Drive
- The auth token is stored locally in your browser
- No data is sent to third-party servers

### Troubleshooting

**"Unauthorized" error when exporting:**
- Double-check that your AUTH_TOKEN matches in both Apps Script and Notova settings
- Make sure you saved the Script Properties (they don't save automatically)

**"Failed to create document":**
- Ensure you granted permissions when deploying the web app
- Check that Google Drive API is enabled: [console.cloud.google.com](https://console.cloud.google.com/)

---

## Usage

### Chat with Your Course Materials

1. Open the Notova side panel (click extension icon)
2. Make sure you're on a Canvas course page
3. Type your question in the chat input
4. Notova will search your synced materials and provide an answer

**Pro tip:** Click the **+** button to attach specific modules for more focused answers!

### Generate Flashcards

1. Go to the **Cards** tab
2. Enter a topic or prompt (e.g., "Chapter 5: Cellular Respiration")
3. Click **Generate with Gemini**
4. Review and edit cards as needed
5. Click **Save Learning Set** to store them

### Create Mindmaps

1. Go to the **Maps** tab
2. Enter a topic
3. Click **Draw Knowledge Map**
4. Interact with the visual map
5. Save for later review

### Snip Questions from AP Classroom

1. Go to any webpage with a question (AP Classroom, etc.)
2. In Notova chat, click the **Scan icon**
3. Click and drag to select the question area
4. Notova will extract the text and offer to generate a study guide

---

## Development

### Project Structure

```
notova/
├── manifest.json              # Extension manifest
├── background.js              # Service worker (sync logic)
├── content.js                 # Canvas page scraper
├── database.js                # Local DB (Dexie.js) + text extraction
├── notova-frontend/           # React + Next.js app
│   ├── app/
│   ├── components/
│   ├── lib/
│   └── out/                   # Built extension UI
├── lib/
│   ├── dexie.min.js           # Local database
│   ├── mammoth.browser.min.js # DOCX extraction
│   └── markmap-*.min.js       # Mindmap visualization
└── *.gs                       # Google Apps Scripts (Docs/Slides)
```

### Available Scripts

```bash
# Development mode (auto-reload)
npm run dev

# Production build
npm run build

# Linting
npm run lint
```

### Tech Stack

- **Frontend:** Next.js 16, React 19, TypeScript, Tailwind CSS 4
- **UI Components:** shadcn/ui, Radix UI
- **Database:** Dexie.js (IndexedDB wrapper)
- **Vector Search:** Voy (WASM-based similarity search)
- **AI:** Google Gemini 2.0 Flash + Embeddings
- **Document Processing:** Mammoth.js (DOCX), Gemini Vision (PDF/Image OCR)
- **Visualization:** Markmap (D3.js)

---

## Privacy & Security

**Notova is local-first:**

- All course materials stored locally in IndexedDB
- Chat history never leaves your device
- No backend server required
- You provide your own API key (no shared keys)
- Vector embeddings generated on-device

**What gets sent to Google:**

- Text extraction requests for PDFs/images (Gemini Vision)
- Embedding generation for RAG search
- Chat completions for AI responses

**What stays local:**

- All synced course materials
- Chat history and sessions
- Flashcards, mindmaps, study guides
- To-do lists

---

## Permissions

Notova requires the following Chrome permissions:

| Permission | Why |
|------------|-----|
| `storage` | Store API key, session data, settings |
| `cookies` | Authenticate with Canvas LMS |
| `tabs` | Create temporary tabs for content scraping |
| `sidePanel` | Display the extension UI |
| `activeTab` | Access current Canvas page |
| `*://*.instructure.com/*` | Access Canvas courses |
| `https://docs.google.com/*` | Export to Google Docs/Slides |
| `https://generativelanguage.googleapis.com/*` | Gemini API |

---

## Troubleshooting

### "No courses loaded"
- Make sure you're logged into Canvas in your browser
- Navigate to a Canvas course page
- Reload the extension (`chrome://extensions/` → reload icon)

### "API Key error"
- Verify your Gemini API key is valid: https://aistudio.google.com/apikey
- Check that you have quota remaining (free tier: 15 requests/minute)
- Make sure the key is saved (green checkmark in settings)

### "Module filtering not working"
- Ensure modules are synced (green "Synced" status)
- Try deselecting and reselecting modules from the + menu
- Clear browser cache and reload extension

### "Snip button doesn't work"
- The snip feature only works on non-extension pages (like Canvas or AP Classroom)
- Make sure you're not on an `chrome://` or `chrome-extension://` page
- Try refreshing the page

### "Sync fails" or "Connection error"
- Check your Canvas session (try logging in again)
- Some school districts have strict CORS policies
- Check browser console for detailed errors (F12 → Console)

---

## Documentation

- [MAMMOTH_PLAN.md](./MAMMOTH_PLAN.md) - DOCX file support documentation

---

## Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

**Development guidelines:**
- Follow existing code style (Prettier + ESLint)
- Add tests for new features
- Update documentation as needed
- Be respectful and inclusive

---

## License

This project is licensed under the Apache License 2.0.

```
Copyright 2025 Notova AI Contributors

Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

    http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.
```

---

## Acknowledgments

- **Gemini API** - AI capabilities by Google
- **Canvas LMS** - Course platform integration
- **shadcn/ui** - Beautiful UI components
- **Dexie.js** - Local-first database
- **Voy-search** - Vector similarity search
- **Markmap** - Mindmap visualization

---

## Roadmap

- [ ] Multi-course chat context
- [ ] Dark mode
- [ ] Quiz mode (practice tests from materials)
- [ ] Collaborative study rooms
- [ ] Mobile app (React Native)
- [ ] Canvas assignment submission integration
- [ ] Anki export for flashcards
- [ ] Notion integration

---

**Made with love for students, by students**

*Notova AI is not affiliated with or endorsed by Instructure, Canvas, or Google.*