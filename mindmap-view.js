// mindmap-view.js
const { Markmap, Transformer } = window.markmap;

document.addEventListener('DOMContentLoaded', () => {
    const markdown = localStorage.getItem('notova_mindmap_data');
    const title = localStorage.getItem('notova_mindmap_title') || 'Notova Mindmap';
    
    if (title) document.title = `${title} - Notova AI`;
    if (document.getElementById('title')) document.getElementById('title').innerText = title;

    if (!markdown) {
        document.body.innerHTML = '<div style="padding: 20px; text-align: center; font-family: sans-serif;"><h3>No mindmap data found.</h3><p>Please open from the Notova Side Panel.</p></div>';
        return;
    }

    const transformer = new Transformer();
    const { root } = transformer.transform(markdown);
    
    const svg = document.querySelector('#markmap');
    const mm = Markmap.create(svg, {
        autoFit: true,
        paddingX: 40,
    });
    
    mm.setData(root);
    mm.fit();

    // Controls
    document.getElementById('fitBtn').addEventListener('click', () => mm.fit());
    
    document.getElementById('downloadBtn').addEventListener('click', () => {
        // Implementation for download as PNG/SVG could go here
        // For now, let's just trigger a print which often works well for PDFs
        window.print();
    });
});
