"use client"

import { useState, useEffect } from "react"
import { GraduationCap, Settings, Sparkles, History, MessageCircle, ArrowLeft, X, Trash2, PlusCircle, Key, Check } from "lucide-react"
import { useNotova } from "@/lib/notova-context"
import * as api from "@/lib/api"
import { removeStoredSessionId, getStoredApiKey, setStoredApiKey } from "@/lib/chrome"

interface PastSession {
  session_id: string
  preview: string
  created_at: string
}

export function ExtensionHeader() {
  const { selectedCourse, setStatus } = useNotova()
  const [historyOpen, setHistoryOpen] = useState(false)
  const [apiKeyOpen, setApiKeyOpen] = useState(false)
  const [apiKey, setApiKey] = useState("")
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved">("idle")
  const [sessions, setSessions] = useState<PastSession[]>([])
  const [loadingHistory, setLoadingHistory] = useState(false)

  const loadHistory = async () => {
    setLoadingHistory(true)
    try {
      const data = await api.listChatSessions(selectedCourse.id)
      setSessions(data.sessions ?? [])
    } catch {
      setSessions([])
    } finally {
      setLoadingHistory(false)
    }
  }

  const handleOpenHistory = () => {
    setApiKeyOpen(false)
    setHistoryOpen(true)
    loadHistory()
  }

  const handleToggleApiKey = async () => {
    setHistoryOpen(false)
    const newOpen = !apiKeyOpen
    setApiKeyOpen(newOpen)
    if (newOpen) {
      const stored = await getStoredApiKey()
      setApiKey(stored || "")
    }
  }

  const handleSaveApiKey = async () => {
    setSaveStatus("saving")
    await setStoredApiKey(apiKey)
    setSaveStatus("saved")
    setStatus("API Key Saved")
    setTimeout(() => {
      setSaveStatus("idle")
      setApiKeyOpen(false)
    }, 1500)
  }

  const handleResumeSession = (sessionId: string) => {
    // Dispatch custom event that ChatPanel listens for
    window.dispatchEvent(
      new CustomEvent("notova:resume-session", { detail: { sessionId } })
    )
    setHistoryOpen(false)
  }

  const handleResetDatabase = async () => {
    if (!confirm("Wipe everything? This cannot be undone.")) return
    try {
      await api.resetDatabase()
      await removeStoredSessionId()
      setStatus("Database Reset")
      // Notify chat to reset
      window.dispatchEvent(new CustomEvent("notova:new-chat"))
    } catch {
      setStatus("❌ Reset failed")
    }
  }

  // Group sessions by date
  const grouped: Record<string, PastSession[]> = {}
  sessions.forEach((s) => {
    const d = new Date(s.created_at)
    const today = new Date()
    const yesterday = new Date(today)
    yesterday.setDate(yesterday.getDate() - 1)

    let label: string
    if (d.toDateString() === today.toDateString()) label = "Today"
    else if (d.toDateString() === yesterday.toDateString()) label = "Yesterday"
    else label = d.toLocaleDateString([], { month: "short", day: "numeric" })

    if (!grouped[label]) grouped[label] = []
    grouped[label].push(s)
  })

  return (
    <>
      <header className="flex items-center justify-between px-4 py-3 bg-primary text-primary-foreground">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center justify-center size-8 rounded-lg bg-accent/20">
            <GraduationCap className="size-5 text-accent" />
          </div>
          <div>
            <h1 className="text-sm font-bold leading-tight tracking-tight">Notova AI</h1>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => window.dispatchEvent(new CustomEvent("notova:new-chat"))}
            className="flex items-center justify-center size-7 rounded-md hover:bg-sidebar-accent transition-colors"
            aria-label="New chat"
          >
            <PlusCircle className="size-4" />
          </button>
          <button
            onClick={handleToggleApiKey}
            className={`flex items-center justify-center size-7 rounded-md hover:bg-sidebar-accent transition-colors ${apiKeyOpen ? "bg-sidebar-accent text-accent" : ""}`}
            aria-label="Set API key"
          >
            <Key className="size-4" />
          </button>
          <button
            onClick={handleOpenHistory}
            className="flex items-center justify-center size-7 rounded-md hover:bg-sidebar-accent transition-colors"
            aria-label="Past conversations"
          >
            <History className="size-4" />
          </button>
          <button
            onClick={handleResetDatabase}
            className="flex items-center justify-center size-7 rounded-md hover:bg-sidebar-accent transition-colors"
            aria-label="Reset database"
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      </header>

      {/* API Key Panel */}
      {apiKeyOpen && (
        <div className="px-4 py-3 bg-secondary/50 border-b border-border animate-in fade-in slide-in-from-top-4 duration-200">
          <div className="flex flex-col gap-2">
            <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
              Gemini API Key
            </label>
            <div className="flex gap-2">
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="Paste key here..."
                className="flex-1 px-3 py-1.5 text-xs bg-background border border-border rounded-md outline-none focus:border-accent transition-colors"
              />
              <button
                onClick={handleSaveApiKey}
                disabled={saveStatus === "saving"}
                className="px-3 py-1.5 text-xs font-semibold bg-accent text-accent-foreground rounded-md hover:opacity-90 transition-all disabled:opacity-50 flex items-center gap-1.5 min-w-[64px] justify-center"
              >
                {saveStatus === "saved" ? (
                  <>
                    <Check className="size-3" />
                    Saved
                  </>
                ) : saveStatus === "saving" ? (
                  "..."
                ) : (
                  "Save"
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* History slide-over panel */}
      {historyOpen && (
        <div className="absolute inset-0 z-50 flex flex-col bg-background animate-in slide-in-from-right-full duration-200">
          {/* History header */}
          <div className="flex items-center justify-between px-4 py-3 bg-primary text-primary-foreground">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setHistoryOpen(false)}
                className="flex items-center justify-center size-7 rounded-md hover:bg-sidebar-accent transition-colors"
                aria-label="Go back"
              >
                <ArrowLeft className="size-4" />
              </button>
              <h2 className="text-sm font-bold">Past Conversations</h2>
            </div>
            <button
              onClick={() => setHistoryOpen(false)}
              className="flex items-center justify-center size-7 rounded-md hover:bg-sidebar-accent transition-colors"
              aria-label="Close history"
            >
              <X className="size-4" />
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto">
            {loadingHistory && (
              <div className="text-center text-xs text-muted-foreground py-8">
                Loading sessions...
              </div>
            )}

            {!loadingHistory && sessions.length === 0 && (
              <div className="text-center text-xs text-muted-foreground py-8">
                No past conversations found.
              </div>
            )}

            {!loadingHistory &&
              Object.entries(grouped).map(([dateLabel, items]) => (
                <div key={dateLabel}>
                  <div className="px-4 pt-3 pb-1">
                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                      {dateLabel}
                    </span>
                  </div>
                  {items.map((convo) => (
                    <button
                      key={convo.session_id}
                      onClick={() => handleResumeSession(convo.session_id)}
                      className="flex items-start gap-3 w-full px-4 py-3 text-left hover:bg-secondary/60 transition-colors border-b border-border/50"
                    >
                      <div className="flex items-center justify-center size-8 rounded-lg bg-accent/10 text-accent shrink-0 mt-0.5">
                        <MessageCircle className="size-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-foreground truncate">
                          {convo.preview}
                        </p>
                        <span className="text-[10px] text-muted-foreground">
                          {new Date(convo.created_at).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              ))}
          </div>
        </div>
      )}
    </>
  )
}
