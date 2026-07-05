/**
 * Notova Google Docs Builder
 * Deploy this as a Web App in your Google Apps Script project.
 * 
 * SETUP: Go to Project Settings → Script Properties → Add User Property
 * Key: AUTH_TOKEN
 * Value: <generate a secure random token>
 */

function getAuthToken() {
  return PropertiesService.getUserProperties().getProperty('AUTH_TOKEN');
}

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    
    // 1. Authentication
    const validToken = getAuthToken();
    if (!validToken || data.token !== validToken) {
      return ContentService.createTextOutput(JSON.stringify({ error: "Unauthorized" }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    
    const title = data.title || "New Study Guide";
    const doc = DocumentApp.create(title);
    const body = doc.getBody();
    
    // 2. Parse and Insert Content (Simplistic Markdown-to-Google Doc conversion)
    const lines = data.content.split('\n');
    
    body.appendParagraph(title).setHeading(DocumentApp.ParagraphHeading.TITLE);
    
    lines.forEach(line => {
      let text = line.trim();
      if (!text) return;
      
      if (text.startsWith('# ')) {
        body.appendParagraph(text.replace('# ', '')).setHeading(DocumentApp.ParagraphHeading.HEADING1);
      } else if (text.startsWith('## ')) {
        body.appendParagraph(text.replace('## ', '')).setHeading(DocumentApp.ParagraphHeading.HEADING2);
      } else if (text.startsWith('### ')) {
        body.appendParagraph(text.replace('### ', '')).setHeading(DocumentApp.ParagraphHeading.HEADING3);
      } else if (text.startsWith('- ')) {
        body.appendListItem(text.replace('- ', '')).setGlyphType(DocumentApp.GlyphType.BULLET);
      } else if (text.includes('|')) {
        // Simple table detection (crude)
        if (text.includes('---')) return; // skip separator row
        const cells = text.split('|').map(c => c.trim()).filter(c => c.length > 0);
        if (cells.length > 1) {
          body.appendTable([cells]);
        }
      } else {
        const p = body.appendParagraph(text);
        // Handle bold/italic if needed (this is complex in Google Docs API, keeping it simple)
      }
    });
    
    const url = doc.getUrl();
    const id = doc.getId();
    
    // Make the document viewable by anyone with the link
    DriveApp.getFileById(id).setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    
    return ContentService.createTextOutput(JSON.stringify({ url: url, id: id }))
      .setMimeType(ContentService.MimeType.JSON);
    
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ error: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
