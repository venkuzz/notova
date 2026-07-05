"use client"

import { useState, useRef, useEffect, useCallback } from "react"
import { Send, Bot, User, Plus, FileText, Check, X, PlusCircle, Scan } from "lucide-react"
import { ScrollArea } from "@/components/ui/scroll-area"
import { useNotova } from "@/lib/notova-context"
import * as api from "@/lib/api"
import { getStoredSessionId, setStoredSessionId, snipAndCapture } from "@/lib/chrome"
import { extractQuestionFromImage } from "@/lib/gemini"

interface Message {
  id: string
  role: "user" | "assistant"
  content: string
  timestamp: Date
  attachedModules?: string[]
  extractedJson?: any
}

export function ChatPanel() {
  const { selectedCourse, modules, syncedModuleIds, setStatus } = useNotova()

  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Hey! I'm Notova AI. Ask me anything about your Canvas courses, or I can help generate flashcards and mindmaps from your material.",
      timestamp: new Date(),
    },
  ])
  const [input, setInput] = useState("")
  const [isTyping, setIsTyping] = useState(false)
  const [plusMenuOpen, setPlusMenuOpen] = useState(false)
  const [selectedModuleIds, setSelectedModuleIds] = useState<string[]>([])
  const [sessionId, setSessionId] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const plusRef = useRef<HTMLDivElement>(null)

  // Auto-scroll on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, isTyping])

  // Close plus menu on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (plusRef.current && !plusRef.current.contains(e.target as Node)) {
        setPlusMenuOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  // Restore session id
  useEffect(() => {
    getStoredSessionId().then((id) => {
      if (id) setSessionId(id)
    })
  }, [])

  // Listen for new-chat and resume-session events from the header
  useEffect(() => {
    const handleNewChat = () => {
      setMessages([
        {
          id: "fresh",
          role: "assistant",
          content: "Starting a new conversation...",
          timestamp: new Date(),
        },
      ])
      setSessionId(null)
      handleStartNewChat()
    }

    const handleResumeSession = async (e: Event) => {
      const { sessionId: sid } = (e as CustomEvent).detail
      setStatus("Loading conversation...")
      setMessages([])
      setSelectedModuleIds([])
      try {
        await setStoredSessionId(sid)
        setSessionId(sid)
        const data = await api.getChatHistory(sid)
        if (data.history && data.history.length > 0) {
          setMessages(
            data.history.map((msg, i) => ({
              id: `hist-${i}`,
              role: msg.role === "user" ? "user" : "assistant",
              content: msg.content,
              timestamp: new Date(msg.created_at),
            }))
          )
          // Restore attached modules from the session
          if (data.module_ids && data.module_ids.length > 0) {
            setSelectedModuleIds(data.module_ids)
          }
          setStatus("History Loaded")
        } else {
          setMessages([
            {
              id: "empty",
              role: "assistant",
              content: "This conversation is empty.",
              timestamp: new Date(),
            },
          ])
          setStatus("Ready")
        }
      } catch {
        setMessages([
          {
            id: "err",
            role: "assistant",
            content: "❌ Failed to load history details.",
            timestamp: new Date(),
          },
        ])
        setStatus("History Error")
      }
    }

    window.addEventListener("notova:new-chat", handleNewChat)
    window.addEventListener("notova:resume-session", handleResumeSession as EventListener)
    return () => {
      window.removeEventListener("notova:new-chat", handleNewChat)
      window.removeEventListener("notova:resume-session", handleResumeSession as EventListener)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleStartNewChat = async () => {
    try {
      const moduleIds =
        syncedModuleIds.length > 0 ? syncedModuleIds : ["1167587"]
      const data = await api.createNewChat(selectedCourse.id, moduleIds)
      await setStoredSessionId(data.session_id)
      setSessionId(data.session_id)
      setStatus("New chat started")
      setMessages((prev) => [
        ...prev,
        {
          id: "newchat",
          role: "assistant",
          content: "Success! How can I help you with your course today?",
          timestamp: new Date(),
        },
      ])
    } catch (e: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: "err-new",
          role: "assistant",
          content: `❌ Error starting new chat. Local database error: ${e.message}`,
          timestamp: new Date(),
        },
      ])
    }
  }

  const toggleModule = (moduleId: string) => {
    setSelectedModuleIds((prev) =>
      prev.includes(moduleId)
        ? prev.filter((id) => id !== moduleId)
        : [...prev, moduleId]
    )
  }

  const removeModule = (moduleId: string) => {
    setSelectedModuleIds((prev) => prev.filter((id) => id !== moduleId))
  }

  const handleSend = async () => {
    if (!input.trim()) return
    const question = input.trim()

    const attachedModuleNames =
      selectedModuleIds.length > 0
        ? selectedModuleIds
          .map((id) => modules.find((m) => m.id === id)?.name)
          .filter(Boolean) as string[]
        : undefined

    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: question,
      timestamp: new Date(),
      attachedModules: attachedModuleNames,
    }

    setMessages((prev) => [...prev, userMessage])
    setInput("")
    setSelectedModuleIds([])
    setIsTyping(true)
    setStatus("Thinking...")

    try {
      // Ensure we have a session
      let sid = sessionId
      if (!sid) {
        const moduleIds =
          syncedModuleIds.length > 0 ? syncedModuleIds : ["1167587"]
        const newChat = await api.createNewChat(selectedCourse.id, moduleIds)
        sid = newChat.session_id
        await setStoredSessionId(sid)
        setSessionId(sid)
      }

      // Determine which modules to use for context
      const contextModuleIds =
        selectedModuleIds.length > 0
          ? selectedModuleIds
          : syncedModuleIds.length > 0
            ? syncedModuleIds
            : ["1167587"]

      const data = await api.askWithMemory(
        sid,
        selectedCourse.id,
        contextModuleIds,
        question
      )

      if (data.answer) {
        setMessages((prev) => [
          ...prev,
          {
            id: (Date.now() + 1).toString(),
            role: "assistant",
            content: data.answer,
            timestamp: new Date(),
          },
        ])
        setStatus("Ready")
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: (Date.now() + 1).toString(),
            role: "assistant",
            content: "❌ Something went wrong. Please try again.",
            timestamp: new Date(),
          },
        ])
      }
    } catch (e: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: "assistant",
          content: `❌ Local AI Error: ${e.message}. Please check your API key in settings.`,
          timestamp: new Date(),
        },
      ])
      setStatus("Connection Error")
    } finally {
      setIsTyping(false)
    }
  }

  const handleSnip = async () => {
    setStatus("Select an area on the screen...")
    try {
      const snipPromise = snipAndCapture()
      const result = await snipPromise
      
      if (!result.success || !result.imageBase64) {
        setStatus("Ready")
        return
      }
      
      setStatus("Extracting question via Gemini...")
      const extractedJson = await extractQuestionFromImage(result.imageBase64)
      
      const markdownMsg = `**Subject:** ${extractedJson.subject}
**Topic:** ${extractedJson.topic}

**Question:** ${extractedJson.question_text}

**Options:**
${extractedJson.options.map((opt: string) => `- ${opt}`).join('\n')}

*Complexity: ${extractedJson.complexity_level}/5*
${extractedJson.correct_answer_hint ? `*Hint:* ${extractedJson.correct_answer_hint}` : ""}`

      // Create a message showcasing the OCR result
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now().toString(),
          role: "assistant",
          content: markdownMsg,
          timestamp: new Date(),
          extractedJson: extractedJson
        },
      ])
      
      setStatus("Ready")
    } catch (e: any) {
        setMessages((prev) => [
          ...prev,
          {
            id: Date.now().toString(),
            role: "assistant",
            content: `❌ OCR Failed: ${e.message}`,
            timestamp: new Date(),
          },
        ])
        setStatus("Error")
    }
  }

  const handleGenerateStudyGuide = async (extractedJson: any) => {
    setStatus("Searching Canvas Materials...")
    try {
      const { searchLocalMaterials, generateContextualStudyGuide } = await import("@/lib/rag");
      
      const contextModuleIds = selectedModuleIds.length > 0 
          ? selectedModuleIds 
          : syncedModuleIds.length > 0 ? syncedModuleIds : [];

      const matchedDocs = await searchLocalMaterials(selectedCourse.id, contextModuleIds, extractedJson.question_text, 3);
      
      setStatus("Synthesizing Study Guide...")
      const studyGuideContent = await generateContextualStudyGuide(extractedJson, matchedDocs);
      
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now().toString(),
          role: "assistant",
          content: studyGuideContent,
          timestamp: new Date(),
          attachedModules: matchedDocs.map((m: any) => m.item_title)
        },
      ])
      
      setStatus("Ready")
    } catch (e: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now().toString(),
          role: "assistant",
          content: `❌ RAG Pipeline Failed: ${e.message}`,
          timestamp: new Date(),
        },
      ])
      setStatus("Error")
    }
  }

  // Available modules from context
  const availableModules = modules.map((m) => ({
    id: m.id,
    name: m.name,
    course: selectedCourse.name,
  }))

  // Render markdown-like formatting
  const formatContent = (text: string) => {
    let formatted = text
      .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
      .replace(/^\* (.*?)$/gm, "<li>$1</li>")
      .replace(/\n\n/g, "<br/><br/>")
      .replace(/\n/g, "<br/>")

    if (formatted.includes("<li>")) {
      formatted = `<ul class="list-disc list-inside space-y-0.5">${formatted}</ul>`.replace(
        /<\/li><br\/>/g,
        "</li>"
      )
    }
    return formatted
  }

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Messages */}
      <ScrollArea className="flex-1 min-h-0">
        <div ref={scrollRef} className="flex flex-col gap-2.5 p-3">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-2 ${msg.role === "user" ? "flex-row-reverse" : "flex-row"}`}
            >
              <div
                className={`flex items-center justify-center size-6 rounded-full shrink-0 ${msg.role === "assistant"
                  ? "bg-accent text-accent-foreground"
                  : "bg-primary text-primary-foreground"
                  }`}
              >
                {msg.role === "assistant" ? (
                  <Bot className="size-3.5" />
                ) : (
                  <User className="size-3.5" />
                )}
              </div>
              <div
                className={`max-w-[80%] rounded-xl text-xs leading-relaxed ${msg.role === "assistant"
                  ? "bg-secondary text-secondary-foreground rounded-tl-sm"
                  : "bg-accent text-accent-foreground rounded-tr-sm"
                  }`}
              >
                {msg.attachedModules && msg.attachedModules.length > 0 && (
                  <div className="flex flex-wrap gap-1 px-3 pt-2 pb-1">
                    {msg.attachedModules.map((name) => (
                      <span
                        key={name}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-foreground/10 text-[9px] font-medium"
                      >
                        <FileText className="size-2" />
                        {name}
                      </span>
                    ))}
                  </div>
                )}
                <div
                  className="px-3 py-2"
                  dangerouslySetInnerHTML={{ __html: formatContent(msg.content) }}
                />
                
                {msg.extractedJson && (
                    <div className="px-3 pb-2">
                        <button 
                            onClick={() => handleGenerateStudyGuide(msg.extractedJson)} 
                            className="w-full py-1.5 bg-accent/10 text-accent hover:bg-accent/20 text-xs font-bold rounded border border-accent/30 transition-colors"
                        >
                            🔮 Generate Canvas Study Guide
                        </button>
                    </div>
                )}
              </div>
            </div>
          ))}

          {isTyping && (
            <div className="flex gap-2">
              <div className="flex items-center justify-center size-6 rounded-full bg-accent text-accent-foreground shrink-0">
                <Bot className="size-3.5" />
              </div>
              <div className="bg-secondary px-3 py-2 rounded-xl rounded-tl-sm">
                <div className="flex gap-1 items-center">
                  <span className="size-1.5 rounded-full bg-muted-foreground animate-fade-in [animation-delay:0ms] opacity-60" />
                  <span className="size-1.5 rounded-full bg-muted-foreground animate-fade-in [animation-delay:150ms] opacity-60" />
                  <span className="size-1.5 rounded-full bg-muted-foreground animate-fade-in [animation-delay:300ms] opacity-60" />
                </div>
              </div>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Selected module chips */}
      {selectedModuleIds.length > 0 && (
        <div className="flex flex-wrap gap-1 px-3 pt-2 pb-0">
          {selectedModuleIds.map((id) => {
            const mod = availableModules.find((m) => m.id === id)
            if (!mod) return null
            return (
              <span
                key={id}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-accent/10 text-[10px] font-medium text-accent border border-accent/20"
              >
                <FileText className="size-2.5" />
                {mod.name}
                <button
                  onClick={() => removeModule(id)}
                  className="ml-0.5 hover:text-foreground transition-colors"
                  aria-label={`Remove ${mod.name}`}
                >
                  <X className="size-2.5" />
                </button>
              </span>
            )
          })}
        </div>
      )}

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          handleSend()
        }}
        className="flex items-center gap-2 p-2 border-t border-border"
      >
        {/* Plus button with module menu */}
        <div ref={plusRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => setPlusMenuOpen(!plusMenuOpen)}
            className={`flex items-center justify-center size-8 rounded-full border transition-colors ${plusMenuOpen || selectedModuleIds.length > 0
              ? "border-accent bg-accent/10 text-accent"
              : "border-border bg-card text-muted-foreground hover:text-foreground hover:border-foreground/30"
              }`}
            aria-label="Attach modules"
          >
            <Plus
              className={`size-4 transition-transform ${plusMenuOpen ? "rotate-45" : ""}`}
            />
          </button>

          {plusMenuOpen && (
            <div className="absolute bottom-full left-0 mb-2 w-56 rounded-lg border border-border bg-card shadow-lg z-50 overflow-hidden">
              <div className="px-3 py-2 border-b border-border">
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                  Include Modules
                </span>
              </div>
              <div className="max-h-44 overflow-y-auto">
                {availableModules.length === 0 && (
                  <div className="px-3 py-4 text-[11px] text-muted-foreground text-center">
                    No modules available. Sync some in the toolbar above.
                  </div>
                )}
                {availableModules.map((mod) => {
                  const isSelected = selectedModuleIds.includes(mod.id)
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => toggleModule(mod.id)}
                      className={`flex items-center gap-2.5 w-full px-3 py-2 text-left transition-colors ${isSelected ? "bg-accent/10" : "hover:bg-secondary/60"
                        }`}
                    >
                      <div
                        className={`flex items-center justify-center size-4 rounded border transition-colors ${isSelected
                          ? "bg-accent border-accent"
                          : "border-border"
                          }`}
                      >
                        {isSelected && (
                          <Check className="size-2.5 text-accent-foreground" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] font-medium text-foreground truncate">
                          {mod.name}
                        </p>
                        <p className="text-[9px] text-muted-foreground">
                          {mod.course}
                        </p>
                      </div>
                    </button>
                  )
                })}
              </div>
              {selectedModuleIds.length > 0 && (
                <div className="px-3 py-2 border-t border-border">
                  <span className="text-[10px] text-muted-foreground">
                    {selectedModuleIds.length} module
                    {selectedModuleIds.length > 1 ? "s" : ""} selected
                  </span>
                </div>
              )}
            </div>
          )}
        </div>


        {/* Scan / Snip button */}
        <button
          type="button"
          onClick={handleSnip}
          className="flex items-center justify-center size-8 rounded-full border border-border bg-card text-muted-foreground hover:text-foreground hover:border-foreground/30 transition-colors shrink-0 group relative overflow-hidden"
          title="Snip Question"
        >
          <div className="absolute inset-0 bg-accent/10 opacity-0 group-hover:opacity-100 transition-opacity" />
          <Scan className="size-4 text-accent" />
        </button>

        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask anything..."
          className="flex-1 px-3 py-2 rounded-full bg-secondary border border-border text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/50"
        />
        <button
          type="submit"
          disabled={!input.trim() || isTyping}
          className="flex items-center justify-center size-8 rounded-full bg-accent text-accent-foreground hover:bg-accent/90 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          aria-label="Send message"
        >
          <Send className="size-3.5" />
        </button>
      </form>
    </div>
  )
}
