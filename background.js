console.log("👻 GHOST ENGINE: Background Service Worker is Wake!");

try {
    importScripts('lib/dexie.min.js', 'lib/mammoth.browser.min.js', 'database.js');
} catch (e) {
    console.error("Failed to load scripts", e);
}

chrome.runtime.onInstalled.addListener(() => {
    console.log("Notova AI Extension Installed Successfully.");
});

// Allow the side panel to open when clicking the action icon
chrome.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: true })
    .catch((error) => console.error(error));

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    console.log("Message received in background:", request.action);

    if (request.action === "fetchCourseData") {
        fetchCanvasData(request.courseId)
            .then(data => sendResponse({ success: true, data: data }))
            .catch(err => sendResponse({ success: false, error: err.message }));
        return true;
    }

    if (request.action === "fetchUserCourses") {
        fetchUserCourses()
            .then(data => sendResponse({ success: true, data: data }))
            .catch(err => sendResponse({ success: false, error: err.message }));
        return true;
    }

    if (request.action === "deepSync") {
        notovaDeepSync(request.courseId, request.moduleId)
            .then(data => sendResponse({ success: true, data: data }))
            .catch(err => sendResponse({ success: false, error: err.message }));
        return true;
    }
    if (request.action === "SNIP_AND_CAPTURE") {
        handleSnipAndCapture().then(sendResponse).catch(e => sendResponse({ success: false, error: e.message }));
        return true;
    }
});

async function handleSnipAndCapture() {
    try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!tab) return { success: false, error: "No active tab" };

        const snipResult = await chrome.tabs.sendMessage(tab.id, { action: "START_SNIP" });
        if (!snipResult?.success) return snipResult;

        // Wait a tiny bit for the selection box overlay to completely disappear
        await new Promise(r => setTimeout(r, 150));
        
        const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'jpeg', quality: 100 });
        
        const response = await fetch(dataUrl);
        const blob = await response.blob();
        const bitmap = await createImageBitmap(blob);
        
        const { x, y, width, height } = snipResult.cropInfo;
        
        // Bound checks to avoid out of bounds drawing
        const drawX = Math.max(0, x);
        const drawY = Math.max(0, y);
        const drawW = Math.min(width, bitmap.width - drawX);
        const drawH = Math.min(height, bitmap.height - drawY);
        
        if (drawW <= 0 || drawH <= 0) {
            return { success: false, error: "Invalid crop dimensions." };
        }

        const offscreen = new OffscreenCanvas(drawW, drawH);
        const ctx = offscreen.getContext('2d');
        
        ctx.drawImage(bitmap, drawX, drawY, drawW, drawH, 0, 0, drawW, drawH);
        
        const croppedBlob = await offscreen.convertToBlob({ type: 'image/jpeg', quality: 0.95 });
        
        const reader = new FileReader();
        return new Promise((resolve) => {
            reader.onloadend = () => {
                resolve({ success: true, imageBase64: reader.result });
            };
            reader.onerror = () => resolve({ success: false, error: "Failed to read blob" });
            reader.readAsDataURL(croppedBlob);
        });

    } catch (error) {
        return { success: false, error: error.message };
    }
}

async function getCanvasDomain() {
    return new Promise((resolve) => {
        chrome.storage.local.get(['canvas_domain'], (result) => {
            if (result.canvas_domain && result.canvas_domain.trim() !== '') {
                // Clean the input to get just the domain
                let domain = result.canvas_domain.trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
                resolve(domain);
            } else {
                resolve("carmel.instructure.com"); // Fallback
            }
        });
    });
}

async function fetchUserCourses() {
    const domain = await getCanvasDomain();
    const url = `https://${domain}/api/v1/courses?per_page=100&enrollment_state=active&include[]=term`;
    const response = await fetch(url, {
        method: 'GET',
        credentials: 'include',
        headers: { 'Accept': 'application/json' }
    });
    if (!response.ok) throw new Error(`Canvas Access Denied (HTTP ${response.status})`);
    const courses = await response.json();
    // Filter out courses without a name (access-restricted)
    return courses
        .filter(c => c.name && !c.access_restricted_by_date)
        .map(c => ({
            id: String(c.id),
            name: c.name,
            code: c.course_code || "",
        }));
}

async function fetchCanvasData(courseId) {
    const domain = await getCanvasDomain();
    const baseUrl = `https://${domain}/api/v1/courses/${courseId}`;
    const response = await fetch(`${baseUrl}/modules?include[]=items&per_page=100`, {
        method: 'GET',
        credentials: 'include',
        headers: { 'Accept': 'application/json' }
    });
    if (!response.ok) throw new Error(`Canvas Access Denied (HTTP ${response.status})`);
    return await response.json();
}

async function notovaDeepSync(courseId, moduleId) {
    const domain = await getCanvasDomain();
    const itemsUrl = `https://${domain}/api/v1/courses/${courseId}/modules/${moduleId}/items`;


    try {
        const response = await fetch(itemsUrl, { credentials: 'include' });
        const items = await response.json();

        if (!Array.isArray(items)) throw new Error("Could not find items.");

        const syncedItemNames = [];

        // Loop ONE BY ONE using temporary tabs
        for (const item of items) {
            console.log(`🔍 Processing: ${item.title}...`);
            let tempTabId = null;

            try {
                console.log(`📡 [${item.type}] Processing: ${item.title}`);
                // 1. Create a temporary BACKGROUND tab
                const tempTab = await chrome.tabs.create({ url: item.html_url, active: false });
                tempTabId = tempTab.id;

                // 2. Wait for the page to load (Wait longer for dynamic content/Google Docs)
                let waitTime = 4500;
                if (item.title.toLowerCase().includes('textbook')) waitTime = 8000;
                await new Promise(resolve => setTimeout(resolve, waitTime));

                console.log(`🔗 Item API URL: ${item.url || 'None'}`);
                console.log(`🔗 Item HTML URL: ${item.html_url}`);

                // 3. Process the item
                if (item.type === 'Page' || item.type === 'Assignment' || item.type === 'Discussion' || item.type === 'Quiz') {
                    const scrapeResponse = await chrome.tabs.sendMessage(tempTabId, { action: "SCRAPE_PAGE" });

                    if (scrapeResponse?.success) {
                        await shipToLocalDB(courseId, moduleId, [{
                            title: item.title,
                            type: 'text_content',
                            content: scrapeResponse.text
                        }]);

                        if (scrapeResponse.files && scrapeResponse.files.length > 0) {
                            for (const file of scrapeResponse.files) {
                                console.log(`🛰️ Deep Syncing linked file: ${file.title}`);
                                let blob = null;
                                try {
                                    blob = await downloadFileDirectly(file.url);
                                } catch (e) {
                                    console.warn(`Failed to download blob for linked file ${file.title}`, e);
                                }

                                await shipToLocalDB(courseId, moduleId, [{
                                    title: `${item.title} - ${file.title}`,
                                    type: 'file',
                                    url: file.url,
                                    blob: blob
                                }]);
                            }
                        }
                        syncedItemNames.push(item.title);
                    }
                }

                if (item.type === 'File' || item.type === 'ExternalTool' || item.type === 'ExternalUrl' || (item.url && item.url.includes('google.com'))) {
                    let downloadUrl = item.url || item.html_url;

                    if (item.type === 'File' && item.url && item.url.includes('/api/v1/')) {
                        try {
                            const apiRes = await fetch(item.url);
                            const fileData = await apiRes.json();
                            if (fileData.download_url) {
                                downloadUrl = fileData.download_url;
                            }
                        } catch (e) {
                            console.warn("Could not resolve Canvas File API URL", e);
                        }
                    }

                    if (downloadUrl.includes("docs.google.com/document/d/")) {
                        downloadUrl = downloadUrl.replace(/\/edit.*$/, "/export?format=pdf");
                    }

                    console.log(`📦 Shipping Primary URL (as blob if possible): ${item.title}`);
                    let blob = null;
                    try {
                        blob = await downloadFileDirectly(downloadUrl);
                    } catch (e) {
                        console.warn(`Failed to download blob for ${item.title}, will index URL only.`, e);
                    }

                    await shipToLocalDB(courseId, moduleId, [{
                        title: item.title,
                        type: 'file',
                        url: downloadUrl,
                        blob: blob
                    }]);
                    syncedItemNames.push(item.title);
                }
            } catch (err) {
                console.error(`❌ Error on ${item.title}:`, err.message);
            } finally {
                // 4. ALWAYS close the temp tab when done
                if (tempTabId) {
                    await chrome.tabs.remove(tempTabId).catch(() => { });
                }
            }
        }

        console.log(`✅ Deep Sync Complete. Total: ${syncedItemNames.length}`);
        
        // Notify all extension tabs to clear Voy cache since materials have changed
        chrome.tabs.query({}, (tabs) => {
            tabs.forEach(tab => {
                if (tab.url && tab.url.includes(chrome.runtime.id)) {
                    chrome.tabs.sendMessage(tab.id, { action: "MATERIALS_UPDATED" }).catch(() => {});
                }
            });
        });
        
        return syncedItemNames;

    } catch (error) {
        console.error("Critical Sync Failure:", error);
        throw error;
    }
}

async function getAllModuleIds(courseId) {
    const domain = await getCanvasDomain();
    const url = `https://${domain}/api/v1/courses/${courseId}/modules?per_page=100`;

    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error("Session expired or unauthorized");

        const modules = await response.json();

        console.log(`--- Modules for Course ${courseId} ---`);
        modules.forEach(m => {
            console.log(`ID: ${m.id} | Name: ${m.name}`);
        });

        return modules.map(m => m.id);
    } catch (err) {
        console.error("Failed to fetch modules using session:", err);
    }
}

/**
 * Downloads a file directly from the background service worker.
 * Bypasses CORS and Base64 message size limits.
 */
async function downloadFileDirectly(url) {
    if (!url) return null;

    // Handle Canvas /files/ links correctly if they aren't already download links
    if (url.includes("/files/") && !url.includes("/download")) {
        const fileIdMatch = url.match(/\/files\/(\d+)/);
        if (fileIdMatch) {
            url = url.split('?')[0].split('#')[0] + "/download?download_frd=1";
            console.log(`🚀 Formatted Canvas Linked Download: ${url}`);
        }
    }

    console.log(`🌐 Background Fetching: ${url}`);
    let response = await fetch(url);

    // Handle Google Drive "Large File Virus Warning" Page
    if (url.includes('drive.google.com') && response.headers.get('content-type')?.includes('text/html')) {
        const html = await response.text();
        if (html.includes('uc-download-link')) {
            console.log("⚠️ Large Google Drive file detected. Attempting to bypass virus warning...");
            // Extract the confirmation link/token
            const match = html.match(/href="([^"]+confirm=[^"]+)"/);
            if (match) {
                let confirmUrl = match[1].replace(/&amp;/g, '&');
                if (!confirmUrl.startsWith('http')) confirmUrl = 'https://drive.google.com' + confirmUrl;
                console.log(`🔗 Retrying with confirmation: ${confirmUrl}`);
                response = await fetch(confirmUrl);
            }
        } else {
            // It's a Google Doc or something that can't be fetched easily as PDF
            // We'll let the scraper handle text extraction if possible
            return null;
        }
    }

    if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`);

    return await response.blob();
}