// content.js
console.log("🎨 Notova Content Script Active");

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    console.log("📥 Content Script received message:", request.action);

    if (request.action === "SCRAPE_PAGE") {
        const response = { success: true, text: "", files: [] };

        // 1. Grab text from known Canvas content areas
        const selectors = [
            '#content .user_content',
            '.wiki-content',
            '.assignment-description',
            '.description.user_content',
            '#topic_content',
            '.quiz-description'
        ];

        let foundTexts = [];
        selectors.forEach(sel => {
            document.querySelectorAll(sel).forEach(el => {
                const txt = el.innerText.trim();
                if (txt) foundTexts.push(txt);
            });
        });

        // Fallback: If nothing specific found, grab the most likely main content container
        if (foundTexts.length === 0) {
            const mainContent = document.querySelector('#content');
            if (mainContent) foundTexts.push(mainContent.innerText.trim());
        }

        response.text = foundTexts.join("\n\n");

        // 2. Find ALL File links (Google Docs, Drive, Canvas Files, and direct PDFs)
        const filePatterns = [
            'a[href*="docs.google.com"]',
            'a[href*="drive.google.com"]',
            'a[href*="/files/"]',
            'a[href$=".pdf"]',
            'a[href*=".pdf?"]',
            'iframe[src*="docs.google.com"]',
            'iframe[src*="drive.google.com"]',
            'iframe[src*=".pdf"]',
            'iframe[src*="instructure.com/files"]'
        ];

        console.log("🕵️ Searching for files in entire document...");
        const seenUrls = new Set();
        const detectedItems = document.querySelectorAll(filePatterns.join(', '));
        console.log(`🕵️ Found ${detectedItems.length} potential file items.`);

        detectedItems.forEach(item => {
            let url = item.href || item.src || "";
            if (!url || !url.startsWith('http')) return;

            // Clean URL from previews/embedded wrappers
            if (url.includes('docs.google.com/viewer')) {
                const match = url.match(/url=([^&]+)/);
                if (match) url = decodeURIComponent(match[1]);
            }
            if (url.includes('google.com/url?q=')) {
                const match = url.match(/q=([^&]+)/);
                if (match) url = decodeURIComponent(match[1]);
            }

            if (seenUrls.has(url)) return;
            seenUrls.add(url);

            let title = item.innerText?.trim() || item.title?.trim() || "Linked Document";

            // Handle Google Docs / Drive
            if (url.includes("docs.google.com/document/d/")) {
                url = url.replace(/\/edit.*$/, "/export?format=pdf");
            } else if (url.includes("docs.google.com/spreadsheets/d/")) {
                url = url.replace(/\/edit.*$/, "/export?format=pdf");
            } else if (url.includes("drive.google.com") && url.includes("/file/d/")) {
                // Convert view link to direct download link
                const fileIdMatch = url.match(/\/file\/d\/([^\/&\?]+)/);
                if (fileIdMatch) {
                    url = `https://drive.google.com/uc?export=download&id=${fileIdMatch[1]}`;
                    console.log(`🚀 Formatted Google Drive Download: ${url}`);
                }
            }

            // Handle Canvas Files (ensure it's a download link)
            if (url.includes("/files/") && !url.includes("/download")) {
                const fileIdMatch = url.match(/\/files\/(\d+)/);
                if (fileIdMatch) {
                    // Strip existing queries and force download
                    url = url.split('?')[0].split('#')[0] + "/download?download_frd=1";
                }
            }

            response.files.push({ url, title });
        });

        sendResponse(response);
    }

    if (request.action === "START_SNIP") {
        const overlay = document.createElement("div");
        overlay.style.position = "fixed";
        overlay.style.top = "0";
        overlay.style.left = "0";
        overlay.style.width = "100vw";
        overlay.style.height = "100vh";
        overlay.style.backgroundColor = "rgba(0,0,0,0.3)";
        overlay.style.zIndex = "999999";
        overlay.style.cursor = "crosshair";
        document.body.appendChild(overlay);

        const selectionBox = document.createElement("div");
        selectionBox.style.position = "absolute";
        selectionBox.style.border = "2px dashed #bd93f9";
        selectionBox.style.backgroundColor = "rgba(189, 147, 249, 0.1)";
        overlay.appendChild(selectionBox);

        let startX, startY;
        let isSelecting = false;

        const onMouseDown = (e) => {
            isSelecting = true;
            startX = e.clientX;
            startY = e.clientY;
            selectionBox.style.left = startX + "px";
            selectionBox.style.top = startY + "px";
            selectionBox.style.width = "0px";
            selectionBox.style.height = "0px";
        };

        const onMouseMove = (e) => {
            if (!isSelecting) return;
            const currentX = e.clientX;
            const currentY = e.clientY;
            const width = Math.abs(currentX - startX);
            const height = Math.abs(currentY - startY);
            selectionBox.style.left = Math.min(startX, currentX) + "px";
            selectionBox.style.top = Math.min(startY, currentY) + "px";
            selectionBox.style.width = width + "px";
            selectionBox.style.height = height + "px";
        };

        const onMouseUp = (e) => {
            if (!isSelecting) return;
            isSelecting = false;
            
            const currentX = e.clientX;
            const currentY = e.clientY;
            const width = Math.abs(currentX - startX);
            const height = Math.abs(currentY - startY);
            const top = Math.min(startY, currentY);
            const left = Math.min(startX, currentX);

            const dpr = window.devicePixelRatio || 1;
            
            overlay.remove();
            document.removeEventListener("keydown", onKeyDown);
            
            if (width > 10 && height > 10) {
                sendResponse({
                    success: true,
                    cropInfo: {
                        x: left * dpr,
                        y: top * dpr,
                        width: width * dpr,
                        height: height * dpr
                    }
                });
            } else {
                sendResponse({ success: false, error: "Selection too small" });
            }
        };

        const onKeyDown = (e) => {
            if (e.key === "Escape") {
                overlay.remove();
                document.removeEventListener("keydown", onKeyDown);
                sendResponse({ success: false, error: "Cancelled" });
            }
        };

        overlay.addEventListener("mousedown", onMouseDown);
        overlay.addEventListener("mousemove", onMouseMove);
        overlay.addEventListener("mouseup", onMouseUp);
        document.addEventListener("keydown", onKeyDown);
        
        // Return true to keep message channel open for async response
        return true; 
    }

    return true;
});