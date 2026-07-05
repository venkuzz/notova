"use client"

declare const chrome: any;

import { useState, useEffect, useRef, useCallback } from "react"
import {
  ChevronRight,
  Circle,
  Plus,
  Minus,
  GitBranch,
  Sparkles,
  Save,
  Loader2,
  ArrowLeft,
  Maximize2,
  ExternalLink,
  X,
} from "lucide-react"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { useNotova } from "@/lib/notova-context"
import * as api from "@/lib/api"

import { Transformer } from "markmap-lib"
import { Markmap } from "markmap-view"

const transformer = new Transformer()

interface SavedMindmap {
  id: string
  title: string
  mermaid_code: string
  created_at: string
}

// ═══════════════════════════════════════════════════════════════
// Main Panel
// ═══════════════════════════════════════════════════════════════

export function MindmapPanel() {
  const { selectedCourse, syncedModuleIds, setStatus } = useNotova()

  const [prompt, setPrompt] = useState("")
  const [isGenerating, setIsGenerating] = useState(false)
  const [markdownData, setMarkdownData] = useState<string | null>(null)
  const [diagramTitle, setDiagramTitle] = useState("")
  const [isSaving, setIsSaving] = useState(false)
  const [savedMindmaps, setSavedMindmaps] = useState<SavedMindmap[]>([])
  const [isPopupOpen, setIsPopupOpen] = useState(false)
  
  const svgRef = useRef<SVGSVGElement>(null)
  const mmRef = useRef<Markmap | null>(null)
  const popupSvgRef = useRef<SVGSVGElement>(null)
  const popupMmRef = useRef<Markmap | null>(null)

  useEffect(() => {
    loadSavedMindmaps()
  }, [selectedCourse.id])

  useEffect(() => {
    if (markdownData && svgRef.current) {
      if (!mmRef.current) {
        mmRef.current = Markmap.create(svgRef.current, {
          autoFit: true,
          paddingX: 20,
        })
      }
      const { root } = transformer.transform(markdownData)
      mmRef.current.setData(root)
      mmRef.current.fit()
    }
  }, [markdownData])

  // POPUP MARKMAP LOGIC
  useEffect(() => {
    let mm: Markmap | null = null;
    
    if (isPopupOpen && markdownData && popupSvgRef.current) {
        // Longer delay to ensure Dialog and SVG dimensions are stable
        const timeout = setTimeout(() => {
            if (popupSvgRef.current) {
                // Always recreate to handle dimension changes correctly in modal
                mm = Markmap.create(popupSvgRef.current, {
                    autoFit: true,
                    paddingX: 40,
                });
                const { root } = transformer.transform(markdownData);
                mm.setData(root);
                mm.fit();
                popupMmRef.current = mm;
            }
        }, 300);
        
        return () => {
            clearTimeout(timeout);
            if (mm) mm.destroy();
        };
    }
  }, [isPopupOpen, markdownData])

  const loadSavedMindmaps = async () => {
    try {
      const data = await api.getMindmaps(selectedCourse.id)
      setSavedMindmaps((data.mindmaps as SavedMindmap[]) ?? [])
    } catch {
      setSavedMindmaps([])
    }
  }

  const handleGenerate = async () => {
    if (!prompt.trim()) return
    setIsGenerating(true)
    setStatus("Generating diagram...")

    try {
      const moduleIds =
        syncedModuleIds.length > 0 ? syncedModuleIds : ["1167587"]
      const data = await api.generateMindmap(
        selectedCourse.id,
        moduleIds,
        prompt
      )

      if (data.markdown_code) {
        setMarkdownData(data.markdown_code)
        setDiagramTitle(prompt.substring(0, 40))
        setStatus("Diagram generated!")
      }
    } catch {
      setStatus("❌ Generation failed")
    } finally {
      setIsGenerating(false)
    }
  }

  const handleSave = async () => {
    if (!markdownData) return
    setIsSaving(true)
    setStatus("Saving diagram...")

    try {
      await api.saveMindmap(
        selectedCourse.id,
        diagramTitle || "Untitled Diagram",
        markdownData
      )
      setStatus("✅ Diagram saved!")
      await loadSavedMindmaps()
    } catch {
      setStatus("❌ Save failed")
    } finally {
      setIsSaving(false)
    }
  }

  const handleLoadMindmap = (item: SavedMindmap) => {
    setMarkdownData(item.mermaid_code)
    setDiagramTitle(item.title)
  }

  const handleOpenWindow = () => {
    if (!markdownData) return;
    localStorage.setItem('notova_mindmap_data', markdownData);
    localStorage.setItem('notova_mindmap_title', diagramTitle || 'Notova Mindmap');
    
    // Open the Chrome extension page in a new window
    // Type-safe way to get the URL in an extension context
    const url = typeof chrome !== 'undefined' && chrome.runtime 
      ? chrome.runtime.getURL('mindmap-view.html') 
      : 'mindmap-view.html';
      
    window.open(url, '_blank', 'width=1200,height=800,menubar=no,toolbar=no,location=no');
    
    setStatus("Opening in new window...");
  }

  return (
    <ScrollArea className="h-full">
      <div className="p-4 flex flex-col gap-4">
        {/* Generate section */}
        <div className="rounded-xl border border-border bg-card p-3 flex flex-col gap-2.5">
          <h3 className="text-xs font-semibold text-foreground flex items-center gap-1.5">
            <GitBranch className="size-3.5 text-accent" />
            Generate Visual Study Guide
          </h3>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="What should the diagram cover? (e.g. 'Photosynthesis steps' or 'Cell hierarchy')"
            className="w-full px-3 py-2 rounded-lg bg-secondary border border-border text-xs text-foreground placeholder:text-muted-foreground resize-none focus:outline-none focus:ring-2 focus:ring-ring/50"
            rows={2}
          />
          <button
            onClick={handleGenerate}
            disabled={isGenerating || !prompt.trim()}
            className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg bg-accent text-accent-foreground text-xs font-semibold hover:bg-accent/90 transition-colors disabled:opacity-50"
          >
            {isGenerating ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                Gemini is drawing...
              </>
            ) : (
              <>
                <Sparkles className="size-3.5" />
                Create Diagram
              </>
            )}
          </button>
        </div>

        {/* Markmap Viewport */}
        {markdownData && (
          <div className="rounded-xl border border-border bg-card overflow-hidden flex flex-col group/viewport">
            <div className="flex items-center justify-between px-3 py-2 border-b border-border bg-secondary/50">
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest leading-none">
                Preview
              </span>
              <div className="flex items-center gap-3">
                <button 
                  onClick={handleOpenWindow}
                  className="flex items-center gap-1 text-[10px] font-semibold text-muted-foreground hover:text-accent transition-colors border-r border-border pr-3"
                  title="Open in separate window"
                >
                  <ExternalLink className="size-2.5" />
                  Pop-out Window
                </button>
                <button 
                  onClick={() => setIsPopupOpen(true)}
                  className="flex items-center gap-1 text-[10px] font-semibold text-accent hover:underline decoration-accent/30"
                >
                  <Maximize2 className="size-2.5" />
                  Full Screen
                </button>
              </div>
            </div>
            <div className="bg-white p-2" style={{ height: "400px" }}>
              <svg
                ref={svgRef}
                className="w-full h-full"
                style={{ cursor: "grab" }}
              />
            </div>

            <div className="flex items-center gap-2 p-3 border-t border-border bg-card">
              <input
                type="text"
                value={diagramTitle}
                onChange={(e) => setDiagramTitle(e.target.value)}
                placeholder="Diagram Title"
                className="flex-1 px-2.5 py-1.5 rounded-md bg-secondary border border-border text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring/50"
              />
              <button
                onClick={handleSave}
                disabled={isSaving}
                className="flex items-center gap-1 px-3 py-1.5 rounded-md bg-emerald-600 text-white text-[10px] font-semibold hover:bg-emerald-700 transition-colors disabled:opacity-50"
              >
                {isSaving ? (
                  <Loader2 className="size-3 animate-spin" />
                ) : (
                  <Save className="size-3" />
                )}
                Save
              </button>
            </div>
          </div>
        )}

        {/* Saved mindmaps */}
        <div className="flex flex-col gap-2">
          <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider">
            Saved Diagrams
          </h3>
          {savedMindmaps.length === 0 && (
            <p className="text-[11px] text-muted-foreground">
              No saved diagrams yet.
            </p>
          )}
          {savedMindmaps.map((item) => (
            <button
              key={item.id}
              onClick={() => handleLoadMindmap(item)}
              className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-card hover:bg-secondary/50 transition-all group"
            >
              <div className="flex items-center gap-2.5">
                <span className="flex items-center justify-center size-6 rounded-md bg-accent/10">
                  <GitBranch className="size-3 text-accent" />
                </span>
                <span className="text-xs font-medium text-card-foreground">
                  {item.title}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-muted-foreground">
                  {new Date(item.created_at).toLocaleDateString()}
                </span>
                <ChevronRight className="size-3.5 text-muted-foreground group-hover:text-foreground transition-colors" />
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* POPUP MODAL (the "AD" feel) */}
      <Dialog open={isPopupOpen} onOpenChange={setIsPopupOpen}>
        <DialogContent className="max-w-[95vw] w-[95vw] h-[90vh] p-0 overflow-hidden border-border bg-background shadow-2xl flex flex-col gap-0 duration-300 scale-in-95">
          <DialogHeader className="px-4 py-3 border-b border-border flex flex-row items-center justify-between space-y-0">
            <div className="flex items-center gap-2.5">
              <div className="size-6 rounded bg-accent/10 flex items-center justify-center">
                <GitBranch className="size-3.5 text-accent" />
              </div>
              <DialogTitle className="text-sm font-bold truncate max-w-[60vw]">
                {diagramTitle || "Mindmap Preview"}
              </DialogTitle>
            </div>
            <div className="flex items-center gap-2">
              <button 
                onClick={handleOpenWindow}
                className="flex items-center justify-center size-8 rounded-md bg-secondary hover:bg-sidebar-accent transition-colors text-muted-foreground hover:text-foreground"
                title="Open in draggable window"
              >
                <ExternalLink className="size-4" />
              </button>
              <span className="text-[10px] font-medium text-muted-foreground bg-secondary px-2 py-0.5 rounded-full">
                Interactive Viewer
              </span>
            </div>
          </DialogHeader>
          <div className="flex-1 bg-white relative overflow-hidden">
             <svg
                ref={popupSvgRef}
                className="w-full h-full"
                style={{ cursor: "grab" }}
              />
              
              {/* Floating controls in modal */}
              <div className="absolute bottom-6 right-6 flex flex-col gap-2">
                <button 
                  onClick={() => popupMmRef.current?.fit()}
                  className="size-10 rounded-full bg-accent text-accent-foreground shadow-lg flex items-center justify-center hover:scale-105 transition-transform"
                  title="Recenter View"
                >
                  <Sparkles className="size-5" />
                </button>
                <button 
                  onClick={() => setIsPopupOpen(false)}
                  className="size-10 rounded-full bg-secondary text-foreground shadow-lg flex items-center justify-center hover:scale-105 transition-transform"
                  title="Close Zen Mode"
                >
                  <X className="size-5" />
                </button>
              </div>
          </div>
        </DialogContent>
      </Dialog>
    </ScrollArea>
  )
}
