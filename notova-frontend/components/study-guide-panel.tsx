"use client"

import { useState, useEffect } from "react"
import {
  BookOpen,
  Sparkles,
  Save,
  Loader2,
  Trash2,
  FileText,
  ChevronRight,
  ArrowLeft,
  FileUp
} from "lucide-react"
import { ScrollArea } from "@/components/ui/scroll-area"
import { useNotova } from "@/lib/notova-context"
import * as api from "@/lib/api"
import { getStoredDocsUrl } from "@/lib/chrome"

interface StudyGuideData {
  id?: number
  title: string
  content: string
  created_at: string
}

export function StudyGuidePanel() {
  const { selectedCourse, syncedModuleIds, setStatus } = useNotova()

  // View states
  const [view, setView] = useState<"main" | "view">("main")

  // Generation
  const [topic, setTopic] = useState("")
  const [isGenerating, setIsGenerating] = useState(false)

  // Active guide
  const [activeGuide, setActiveGuide] = useState<StudyGuideData | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [isExporting, setIsExporting] = useState(false)

  // Saved guides
  const [savedGuides, setSavedGuides] = useState<StudyGuideData[]>([])

  // Load saved guides on mount and course change
  useEffect(() => {
    loadSavedGuides()
  }, [selectedCourse.id])

  const loadSavedGuides = async () => {
    try {
      const data = await api.getStudyGuides(selectedCourse.id)
      setSavedGuides(data.guides ?? [])
    } catch {
      setSavedGuides([])
    }
  }

  // ─── Generation ─────────────────────────────────────────────

  const handleGenerate = async () => {
    if (!topic.trim()) return
    setIsGenerating(true)
    setStatus("Generating study guide...")

    try {
      const moduleIds = syncedModuleIds.length > 0 ? syncedModuleIds : []
      const data = await api.generateStudyGuide(
        selectedCourse.id,
        moduleIds,
        topic
      )
      
      if (data.markdown) {
        const newGuide: StudyGuideData = {
          title: topic,
          content: data.markdown,
          created_at: new Date().toISOString()
        }
        setActiveGuide(newGuide)
        setView("view")
        setStatus("Study guide ready!")
      }
    } catch (err: any) {
      setStatus(`❌ Generation failed: ${err.message}`)
    } finally {
      setIsGenerating(false)
    }
  }

  // ─── Save ───────────────────────────────────────────────────

  const handleSave = async () => {
    if (!activeGuide) return
    setIsSaving(true)
    setStatus("Saving study guide...")

    try {
      await api.saveStudyGuide(
        selectedCourse.id,
        activeGuide.title,
        activeGuide.content
      )
      setStatus("✅ Saved to history!")
      await loadSavedGuides()
      // We stay in view but "save" is successful
    } catch {
      setStatus("❌ Save failed")
    } finally {
      setIsSaving(false)
    }
  }

  // ─── Export ─────────────────────────────────────────────────

  const handleExport = async () => {
    if (!activeGuide) return
    
    const webAppUrl = await getStoredDocsUrl()
    if (!webAppUrl) {
      alert("Please set your Google Docs Builder Web App URL in settings first.")
      return
    }

    setIsExporting(true)
    setStatus("Exporting to Google Docs...")

    try {
      const payload = {
        token: "NOTOVA_PRESENTATION_SECRET_2024",
        title: activeGuide.title,
        content: activeGuide.content
      }

      // Using no-cors because Apps Script often requires it for simple POSTs from extensions
      await fetch(webAppUrl, {
        method: 'POST',
        mode: 'no-cors',
        body: JSON.stringify(payload)
      })

      setStatus("✅ Export sent! Check your Google Drive.")
    } catch (err) {
      console.error("Export error:", err)
      setStatus("❌ Export failed")
    } finally {
      setIsExporting(false)
    }
  }

  // ─── Load existing ──────────────────────────────────────────

  const handleLoadGuide = (guide: StudyGuideData) => {
    setActiveGuide(guide)
    setView("view")
    setStatus("Viewing saved guide")
  }

  // ─── Formatting ─────────────────────────────────────────────

  const formatContent = (text: string) => {
    if (!text) return ""
    return text
      .replace(/^# (.*$)/gim, '<h1 class="text-lg font-bold border-b border-border pb-1 mb-3 mt-4">$1</h1>')
      .replace(/^## (.*$)/gim, '<h2 class="text-md font-semibold mb-2 mt-4">$1</h2>')
      .replace(/^### (.*$)/gim, '<h3 class="text-sm font-medium mb-1 mt-3">$1</h3>')
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/^- (.*$)/gim, '<li class="ml-4 list-disc">$1</li>')
      .replace(/\n\n/g, '<p class="mb-3"></p>')
      .replace(/\n/g, '<br/>')
      .replace(/\|(.+)\|/g, (match) => {
        const cells = match.split('|').filter(c => c.trim().length > 0);
        if (cells.length < 2) return match;
        return `<div class="grid gap-px bg-border border border-border my-2" style="grid-template-columns: repeat(${cells.length}, 1fr)">
            ${cells.map(c => `<div class="bg-card p-1.5 text-[10px] break-words">${c.trim()}</div>`).join('')}
        </div>`;
      });
  }

  // ═══════════════════════════════════════════════════════════
  // MAIN VIEW
  // ═══════════════════════════════════════════════════════════
  if (view === "main") {
    return (
      <ScrollArea className="h-full min-h-0">
        <div className="p-4 flex flex-col gap-4">
          {/* Generate section */}
          <div className="rounded-xl border border-border bg-card p-3 flex flex-col gap-2.5">
            <h3 className="text-xs font-semibold text-foreground flex items-center gap-1.5">
              <Sparkles className="size-3.5 text-accent" />
              New Study Guide
            </h3>
            <textarea
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Enter a topic or unit (e.g. Unit 4: Transoceanic Interconnections)"
              className="w-full px-3 py-2 rounded-lg bg-secondary border border-border text-xs text-foreground placeholder:text-muted-foreground resize-none focus:outline-none focus:ring-2 focus:ring-ring/50"
              rows={3}
            />
            <button
              onClick={handleGenerate}
              disabled={isGenerating || !topic.trim()}
              className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-accent text-accent-foreground text-xs font-semibold hover:bg-accent/90 transition-colors disabled:opacity-50"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  Creating your guide...
                </>
              ) : (
                <>
                  <BookOpen className="size-3.5" />
                  Generate Study Guide
                </>
              )}
            </button>
          </div>

          {/* History */}
          <div className="flex flex-col gap-2">
            <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider">
              Previous Guides
            </h3>
            {savedGuides.length === 0 && (
              <p className="text-[11px] text-muted-foreground">
                No saved guides yet. Start by generating one!
              </p>
            )}
            {savedGuides.map((guide) => (
              <button
                key={guide.id}
                onClick={() => handleLoadGuide(guide)}
                className="flex items-center justify-between p-3 rounded-lg border border-border bg-card hover:bg-secondary/50 transition-all group text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="flex items-center justify-center size-8 rounded-md bg-accent/10">
                    <FileText className="size-4 text-accent" />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-xs font-medium text-card-foreground line-clamp-1">
                      {guide.title}
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      {new Date(guide.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>
                <ChevronRight className="size-3 text-muted-foreground group-hover:translate-x-0.5 transition-transform" />
              </button>
            ))}
          </div>
        </div>
      </ScrollArea>
    )
  }

  // ═══════════════════════════════════════════════════════════
  // VIEW MODE
  // ═══════════════════════════════════════════════════════════
  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      {/* Header */}
      <div className="p-3 border-b border-border flex items-center justify-between bg-card/50 shrink-0">
        <button
          onClick={() => setView("main")}
          className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="size-3.5" />
          Back
        </button>
        <div className="flex gap-2">
          {!activeGuide?.id && (
<button
            onClick={handleSave}
            disabled={isSaving}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-accent/10 text-accent hover:bg-accent/20 text-[10px] font-bold border border-accent/20 transition-colors disabled:opacity-50"
          >
            {isSaving ? <Loader2 className="size-3 animate-spin" /> : <Save className="size-3" />}
            Save
          </button>
          )}
          <button
            onClick={handleExport}
            disabled={isExporting}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-accent/10 text-accent hover:bg-accent/20 text-[10px] font-bold border border-accent/20 transition-colors disabled:opacity-50"
          >
            {isExporting ? <Loader2 className="size-3 animate-spin" /> : <FileUp className="size-3" />}
            Export Docs
          </button>
        </div>
      </div>

      {/* Content */}
      <ScrollArea className="flex-1 min-h-0">
        <div className="p-5">
           <div 
             className="text-xs leading-relaxed text-foreground select-text"
             dangerouslySetInnerHTML={{ __html: formatContent(activeGuide?.content || "") }}
           />
        </div>
      </ScrollArea>
    </div>
  )

}
