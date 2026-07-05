// database.js
// Setting up the Dexie.js local First Database architecture.
// Eliminating backend costs by keeping course materials purely on-device.

const db = new Dexie('NotovaLocalDB');

// Defines the schema for our local-first index
db.version(1).stores({
    materials: '++id, course_id, module_id, item_title, item_type'
});

db.version(5).stores({
    materials: '++id, course_id, module_id, item_title, item_type',
    chat_sessions: 'session_id, course_id, title',
    chat_history: '++id, session_id, role, created_at',
    flashcard_sets: 'id, course_id',
    flashcards: '++id, set_id',
    mindmaps: '++id, course_id',
    todos: '++id, title, course, due_date, completed, removed, label, created_at',
    study_guides: '++id, course_id, title, content, created_at'
});


// Since we are running inside a Service Worker for background operations,
// we ensure `db` is accessible.
self.db = db;

function getGeminiAPIKey() {
    return new Promise((resolve) => {
        chrome.storage.local.get(['gemini_api_key'], (result) => {
            resolve(result.gemini_api_key || null);
        });
    });
}

function chunkText(text, maxChars = 4000) {
    if (!text) return [];
    const chunks = [];
    for (let i = 0; i < text.length; i += maxChars) {
        chunks.push(text.substring(i, Math.min(i + maxChars, text.length)));
    }
    return chunks;
}

async function generateEmbedding(text, apiKey) {
    if (!text || text.trim().length === 0) return null;
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent?key=${apiKey}`;
    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                content: { parts: [{ text: text }] }
            })
        });
        if (!response.ok) {
            console.error("Embedding API Error:", await response.text());
            return null;
        }
        const data = await response.json();
        return data.embedding?.values || null;
    } catch (e) {
        console.error("Fetch failed for embedding:", e);
        return null;
    }
}

function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
            const base64 = reader.result.split(',')[1];
            resolve(base64);
        };
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });
}

/**
 * Uses Gemini 1.5 Flash to extract text from a file blob (PDF or Image).
 * Fast, free (within quota), and highly accurate.
 */
async function extractTextFromBlob(blob, apiKey) {
    if (!blob || !apiKey) return null;
    
    let mimeType = blob.type?.toLowerCase() || 'application/octet-stream';
    const suggestedMimeTypes = [
        'application/pdf',
        'image/png', 'image/jpeg', 'image/webp', 'image/heic', 'image/heif',
        'audio/wav', 'audio/mp3', 'audio/aiff', 'audio/aac', 'audio/ogg', 'audio/flac',
        'video/mp4', 'video/mpeg', 'video/mov', 'video/avi', 'video/x-flv', 'video/mpg', 'video/webm', 'video/wmv', 'video/3gpp'
    ];

    // If mimeType is generic, try to sniff it
    if (mimeType === 'application/octet-stream' || !mimeType) {
        const headerBlob = blob.slice(0, 5);
        const headerText = await headerBlob.text();
        if (headerText === '%PDF-') {
            console.log("📄 Detected hidden PDF based on file signature. Overriding MIME type.");
            mimeType = 'application/pdf';
        }
    }

    const isSupported = suggestedMimeTypes.includes(mimeType);
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`;
    
    try {
        let parts = [];
        
        if (isSupported) {
            // Send as file attachment
            const base64 = await blobToBase64(blob);
            parts = [
                { text: "Extract all the text content from this document. Respond with ONLY the extracted text, no preamble. If this is a PDF, perform OCR to get all visible text." },
                { inlineData: { mimeType, data: base64 } }
            ];
        } else {
            // Fallback: Try reading as text
            console.log(`📝 Non-standard file type (${mimeType}). Attempting text-based extraction...`);
            let rawText = await blob.text();
            if (!rawText || rawText.length < 5) return null;

            // Safety check: If it looks like raw PDF code, it shouldn't be here
            if (rawText.includes('/FlateDecode') || rawText.includes('/XObject') || rawText.startsWith('%PDF-')) {
                console.warn("🚫 Caught raw PDF stream content in text fallback. This file needs special handling.");
                // This shouldn't happen with our signature check, but it's a safety net.
                return null;
            }

            const MAX_CHARS_PER_CHUNK = 800000; 
            if (rawText.length > MAX_CHARS_PER_CHUNK) {
                console.log(`⚠️ File is too large (${rawText.length} chars). Chunking for complete extraction...`);
                const rawChunks = [];
                for (let i = 0; i < rawText.length; i += MAX_CHARS_PER_CHUNK) {
                    rawChunks.push(rawText.substring(i, i + MAX_CHARS_PER_CHUNK));
                }

                let finalExtractedText = "";
                for (let i = 0; i < rawChunks.length; i++) {
                    console.log(`🧠 Processing chunk ${i + 1}/${rawChunks.length} for ${mimeType} extraction...`);
                    const chunkParts = [
                        { text: `The following is a partial raw file content of type ${mimeType} (Part ${i + 1} of ${rawChunks.length}). Please extract all the actual text content from it, removing any code formatting or control words (like RTF tags). Respond with ONLY the extracted text content.\n\nFILE CONTENT:\n${rawChunks[i]}` }
                    ];

                    try {
                        const chunkResponse = await fetch(url, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ contents: [{ parts: chunkParts }] })
                        });

                        if (chunkResponse.ok) {
                            const chunkData = await chunkResponse.json();
                            const chunkText = chunkData.candidates?.[0]?.content?.parts?.[0]?.text;
                            if (chunkText) {
                                finalExtractedText += chunkText + "\n";
                            }
                        } else {
                            console.error(`❌ Error extracting chunk ${i + 1}:`, await chunkResponse.text());
                        }
                    } catch (err) {
                        console.error(`❌ Fetch failed for chunk ${i + 1}:`, err);
                    }

                    // Small delay to avoid rate limiting
                    if (rawChunks.length > 1) await new Promise(r => setTimeout(r, 2000));
                }
                return finalExtractedText.trim() || null;
            }
            
            parts = [
                { text: `The following is a raw file content of type ${mimeType}. Please extract and summarize the actual text content from it, removing any code formatting or control words (like RTF tags) if present. Respond with ONLY the extracted text content.\n\nFILE CONTENT:\n${rawText}` }
            ];
        }

        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ contents: [{ parts }] })
        });

        if (!response.ok) {
            console.error("Text Extraction Error:", await response.text());
            return null;
        }

        const data = await response.json();
        const extractedResult = data.candidates?.[0]?.content?.parts?.[0]?.text;
        return extractedResult || null;
    } catch (e) {
        console.error("Failed to extract text from blob:", e);
        return null;
    }
}

/**
 * Uses mammoth.js to extract raw text from a .docx file blob.
 * This is faster and works locally without an API key.
 */
async function extractTextFromDocx(blob) {
    if (!blob) return null;
    try {
        const arrayBuffer = await blob.arrayBuffer();
        // mammoth is loaded in the global/self scope by importScripts
        if (typeof self.mammoth === 'undefined') {
            console.error("Mammoth.js not loaded. Make sure lib/mammoth.browser.min.js exists.");
            return null;
        }
        const result = await self.mammoth.convertToMarkdown({ arrayBuffer: arrayBuffer });
        return result.value || null;
    } catch (e) {
        console.error("Mammoth.js DOCX extraction failed:", e);
        return null;
    }
}

/**
 * Stores synced items into Dexie (replaces Supabase logic)
 * 
 * @param {string} courseId 
 * @param {string} moduleId 
 * @param {Array} syncResults Array of objects {title, type, content, url, blob}
 */
async function shipToLocalDB(courseId, moduleId, syncResults) {
    const apiKey = await getGeminiAPIKey();
    if (!apiKey) {
        console.warn("⚠️ No Gemini API Key found in options. Skipping vector embeddings.");
    }

    for (const item of syncResults) {
        try {
            let fullText = item.content || '';
            
            // Priority 1: DOCX Conversion (Local)
            const isDocx = (item.title?.toLowerCase().endsWith('.docx') || item.url?.toLowerCase().endsWith('.docx') || item.blob?.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
            
            if (!fullText && item.blob && isDocx) {
                console.log(`📑 Converting DOCX to text: ${item.tile || item.title}...`);
                const extractedText = await extractTextFromDocx(item.blob);
                if (extractedText) {
                    fullText = extractedText;
                }
            }

            // Priority 2: Gemini OCR/Extraction (PDF, Image, Doc)
            if (!fullText && item.blob && apiKey) {
                // If blob type is missing/generic, check filename extension as a hint
                const isPdf = (item.title?.toLowerCase().endsWith('.pdf') || item.url?.toLowerCase().endsWith('.pdf'));
                if (isPdf && (!item.blob.type || item.blob.type === 'application/octet-stream')) {
                   console.log(`🏷️ Hinting PDF type for ${item.title} based on extension.`);
                   // We don't overwrite the blob type directly as it might be read-only, 
                   // but extractTextFromBlob now handles signature sniffing.
                }

                console.log(`👁️ Extracting text from blob using Gemini: ${item.title}...`);
                
                // Add a small delay (1s) to help avoid 429 Quota Exceeded errors during batch syncs
                await new Promise(r => setTimeout(r, 1000));
                
                const extractedText = await extractTextFromBlob(item.blob, apiKey);
                if (extractedText) {
                    fullText = extractedText;
                }
            }
            
            // Fallback to URL if we still have nothing
            if (!fullText) fullText = item.url || '';

            const chunks = chunkText(fullText, 4000);
            
            // If truly empty, still save the metadata (without embedding)
            if (chunks.length === 0) {
                await self.db.materials.add({
                    course_id: String(courseId),
                    module_id: String(moduleId),
                    item_title: item.title,
                    item_type: item.type,
                    content: '',
                    url: item.url || '',
                    embedding: null,
                    timestamp: Date.now()
                });
                console.log(`✅ Indexed locally via Dexie: ${item.title} (No Text)`);
                continue;
            }
            
            for (let i = 0; i < chunks.length; i++) {
                const chunkStr = chunks[i];
                let embedding = null;
                
                if (apiKey) {
                    console.log(`🧠 Generating embedding for: ${item.title} (Part ${i + 1}/${chunks.length})...`);
                    embedding = await generateEmbedding(chunkStr, apiKey);
                    
                    // Always delay between embedding requests to avoid 429 rate limits
                    await new Promise(r => setTimeout(r, 600));
                }
                
                const chunkTitle = chunks.length > 1 ? `${item.title} (Part ${i + 1})` : item.title;
                
                await self.db.materials.add({
                    course_id: String(courseId),
                    module_id: String(moduleId),
                    item_title: chunkTitle,
                    item_type: item.type,
                    content: chunkStr,
                    url: item.url || '',
                    embedding: embedding,
                    timestamp: Date.now()
                });
                console.log(`✅ Indexed locally via Dexie: ${chunkTitle} (Embedded: ${!!embedding})`);
            }
        } catch (error) {
            console.error(`❌ Dexie Error for ${item.title}:`, error);
        }
    }
}
