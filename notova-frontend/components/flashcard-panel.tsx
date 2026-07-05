"use client"

import { useState, useEffect } from "react"
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Shuffle,
  Plus,
  Sparkles,
  Save,
  Loader2,
  Trash2,
  Edit3,
  ArrowLeft,
  X,
} from "lucide-react"
import { ScrollArea } from "@/components/ui/scroll-area"
import { useNotova } from "@/lib/notova-context"
import * as api from "@/lib/api"

interface FlashcardData {
  id?: string
  question: string
  answer: string
}

interface SavedDeck {
  id: string
  title: string
  created_at: string
}

export function FlashcardPanel() {
  const { selectedCourse, syncedModuleIds, setStatus } = useNotova()

  // View states
  const [view, setView] = useState<"main" | "study" | "edit">("main")

  // Generation
  const [prompt, setPrompt] = useState("")
  const [isGenerating, setIsGenerating] = useState(false)

  // Active deck
  const [activeDeckId, setActiveDeckId] = useState<string | null>(null)
  const [deckTitle, setDeckTitle] = useState("")
  const [cards, setCards] = useState<FlashcardData[]>([])

  // Study mode
  const [currentIndex, setCurrentIndex] = useState(0)
  const [isFlipped, setIsFlipped] = useState(false)

  // AI editing
  const [aiEditPrompt, setAiEditPrompt] = useState("")
  const [isAiEditing, setIsAiEditing] = useState(false)

  // Saved decks
  const [savedDecks, setSavedDecks] = useState<SavedDeck[]>([])
  const [isSaving, setIsSaving] = useState(false)

  // Load saved decks on mount and course change
  useEffect(() => {
    loadSavedDecks()
  }, [selectedCourse.id])

  const loadSavedDecks = async () => {
    try {
      const data = await api.getFlashcardSets(selectedCourse.id)
      setSavedDecks(data.sets ?? [])
    } catch {
      setSavedDecks([])
    }
  }

  // ─── Generation ─────────────────────────────────────────────

  const handleGenerate = async () => {
    if (!prompt.trim()) return
    setIsGenerating(true)
    setStatus("Generating flashcards...")

    try {
      const moduleIds =
        syncedModuleIds.length > 0 ? syncedModuleIds : ["1167587"]
      const data = await api.generateFlashcards(
        selectedCourse.id,
        moduleIds,
        prompt
      )
      if (data.cards) {
        setCards(data.cards)
        setDeckTitle(prompt.substring(0, 40))
        setActiveDeckId(null)
        setView("edit")
        setStatus("Cards generated!")
      }
    } catch {
      setStatus("❌ Generation failed")
    } finally {
      setIsGenerating(false)
    }
  }

  // ─── AI Edit ────────────────────────────────────────────────

  const handleAiEdit = async () => {
    if (!aiEditPrompt.trim()) return
    setIsAiEditing(true)
    setStatus("AI is rewriting cards...")

    try {
      const data = await api.editFlashcardsAI(cards, aiEditPrompt)
      if (data.cards) {
        setCards(data.cards)
        setAiEditPrompt("")
        setStatus("✨ Cards refined by AI!")
      }
    } catch {
      setStatus("❌ AI edit failed")
    } finally {
      setIsAiEditing(false)
    }
  }

  // ─── Save ───────────────────────────────────────────────────

  const handleSave = async () => {
    if (cards.length === 0) return
    setIsSaving(true)
    setStatus("Saving deck...")

    try {
      const data = await api.saveFlashcardSet({
        id: activeDeckId,
        course_id: selectedCourse.id,
        title: deckTitle || "Untitled Deck",
        cards: cards.map((c) => ({
          id: c.id || null,
          question: c.question,
          answer: c.answer,
        })),
      })
      setActiveDeckId(data.set_id)
      setStatus("✅ Deck saved!")
      await loadSavedDecks()
      setView("main")
    } catch {
      setStatus("❌ Save failed")
    } finally {
      setIsSaving(false)
    }
  }

  // ─── Load existing deck ─────────────────────────────────────

  const handleLoadDeck = async (deckId: string, title: string) => {
    setStatus("Loading cards...")
    try {
      const data = await api.getFlashcards(deckId)
      setCards(data.cards ?? [])
      setDeckTitle(title)
      setActiveDeckId(deckId)
      setCurrentIndex(0)
      setIsFlipped(false)
      setView("study")
      setStatus("Deck loaded")
    } catch {
      setStatus("❌ Load cards failed")
    }
  }

  // ─── Study navigation ──────────────────────────────────────

  const card = cards[currentIndex]

  const goNext = () => {
    setIsFlipped(false)
    setCurrentIndex((prev) => (prev + 1) % cards.length)
  }

  const goPrev = () => {
    setIsFlipped(false)
    setCurrentIndex((prev) => (prev - 1 + cards.length) % cards.length)
  }

  const shuffle = () => {
    setIsFlipped(false)
    setCurrentIndex(Math.floor(Math.random() * cards.length))
  }

  // ═══════════════════════════════════════════════════════════
  // MAIN VIEW — Generation + Saved Decks
  // ═══════════════════════════════════════════════════════════
  if (view === "main") {
    return (
      <ScrollArea className="h-full">
        <div className="p-4 flex flex-col gap-4">
          {/* Generate section */}
          <div className="rounded-xl border border-border bg-card p-3 flex flex-col gap-2.5">
            <h3 className="text-xs font-semibold text-foreground flex items-center gap-1.5">
              <Sparkles className="size-3.5 text-accent" />
              Create New Deck
            </h3>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="What should the flashcards cover? (e.g. Chapter 4 key terms)"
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
                  Gemini is writing...
                </>
              ) : (
                <>
                  <Sparkles className="size-3.5" />
                  Generate with Gemini
                </>
              )}
            </button>
          </div>

          {/* Saved decks */}
          <div className="flex flex-col gap-2">
            <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider">
              Your Decks
            </h3>
            {savedDecks.length === 0 && (
              <p className="text-[11px] text-muted-foreground">
                No flashcard sets yet. Generate some above!
              </p>
            )}
            {savedDecks.map((deck) => (
              <button
                key={deck.id}
                onClick={() => handleLoadDeck(deck.id, deck.title)}
                className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-card hover:bg-secondary/50 transition-all group"
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex items-center justify-center size-6 rounded-md bg-accent/10">
                    <ChevronRight className="size-3 text-accent" />
                  </span>
                  <span className="text-xs font-medium text-card-foreground">
                    {deck.title}
                  </span>
                </div>
                <span className="text-[10px] text-muted-foreground">
                  {new Date(deck.created_at).toLocaleDateString()}
                </span>
              </button>
            ))}
          </div>
        </div>
      </ScrollArea>
    )
  }

  // ═══════════════════════════════════════════════════════════
  // STUDY VIEW — Flip through cards
  // ═══════════════════════════════════════════════════════════
  if (view === "study" && card) {
    return (
      <ScrollArea className="h-full">
        <div className="p-4 flex flex-col gap-4">
          {/* Top bar */}
          <div className="flex items-center justify-between">
            <button
              onClick={() => setView("main")}
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft className="size-3" />
              Back
            </button>
            <span className="text-xs font-medium text-muted-foreground">
              {currentIndex + 1} / {cards.length} cards
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={shuffle}
                className="flex items-center justify-center size-7 rounded-md hover:bg-secondary transition-colors text-muted-foreground hover:text-foreground"
                aria-label="Shuffle cards"
              >
                <Shuffle className="size-3.5" />
              </button>
              <button
                onClick={() => setView("edit")}
                className="flex items-center justify-center size-7 rounded-md hover:bg-secondary transition-colors text-muted-foreground hover:text-foreground"
                aria-label="Edit deck"
              >
                <Edit3 className="size-3.5" />
              </button>
            </div>
          </div>

          {/* Flashcard */}
          <button
            onClick={() => setIsFlipped(!isFlipped)}
            className="relative w-full min-h-[180px] rounded-xl border border-border bg-card shadow-sm cursor-pointer transition-all hover:shadow-md focus:outline-none focus:ring-2 focus:ring-ring"
            style={{ perspective: "600px" }}
            aria-label={isFlipped ? "Show question" : "Show answer"}
          >
            <div
              className="absolute inset-0 flex flex-col items-center justify-center p-6 rounded-xl transition-all duration-500"
              style={{
                backfaceVisibility: "hidden",
                transform: isFlipped ? "rotateY(180deg)" : "rotateY(0deg)",
              }}
            >
              <span className="inline-block px-2 py-0.5 text-[10px] font-medium rounded-full bg-accent/10 text-accent mb-3">
                Question
              </span>
              <p className="text-sm font-semibold text-card-foreground text-center text-balance leading-relaxed">
                {card.question}
              </p>
              <span className="mt-4 text-[10px] text-muted-foreground">
                tap to flip
              </span>
            </div>
            <div
              className="absolute inset-0 flex flex-col items-center justify-center p-6 rounded-xl bg-accent/5 transition-all duration-500"
              style={{
                backfaceVisibility: "hidden",
                transform: isFlipped ? "rotateY(0deg)" : "rotateY(-180deg)",
              }}
            >
              <span className="inline-block px-2 py-0.5 text-[10px] font-medium rounded-full bg-accent/10 text-accent mb-3">
                Answer
              </span>
              <p className="text-sm text-card-foreground text-center text-balance leading-relaxed">
                {card.answer}
              </p>
            </div>
          </button>

          {/* Navigation */}
          <div className="flex items-center justify-center gap-2">
            <button
              onClick={goPrev}
              className="flex items-center justify-center size-9 rounded-lg border border-border bg-card hover:bg-secondary transition-colors"
              aria-label="Previous card"
            >
              <ChevronLeft className="size-4 text-foreground" />
            </button>
            <button
              onClick={() => setIsFlipped(false)}
              className="flex items-center justify-center size-9 rounded-lg border border-border bg-card hover:bg-secondary transition-colors"
              aria-label="Reset card"
            >
              <RotateCcw className="size-3.5 text-muted-foreground" />
            </button>
            <button
              onClick={goNext}
              className="flex items-center justify-center size-9 rounded-lg border border-border bg-card hover:bg-secondary transition-colors"
              aria-label="Next card"
            >
              <ChevronRight className="size-4 text-foreground" />
            </button>
          </div>

          {/* Progress dots */}
          <div className="flex items-center justify-center gap-1.5 flex-wrap">
            {cards.map((_, i) => (
              <button
                key={i}
                onClick={() => {
                  setIsFlipped(false)
                  setCurrentIndex(i)
                }}
                className={`size-2 rounded-full transition-all ${i === currentIndex
                  ? "bg-accent scale-125"
                  : "bg-border hover:bg-muted-foreground/40"
                  }`}
                aria-label={`Go to card ${i + 1}`}
              />
            ))}
          </div>
        </div>
      </ScrollArea>
    )
  }

  // ═══════════════════════════════════════════════════════════
  // EDIT VIEW — Edit cards + AI refine + Save
  // ═══════════════════════════════════════════════════════════
  return (
    <ScrollArea className="h-full">
      <div className="p-4 flex flex-col gap-3">
        {/* Top bar */}
        <div className="flex items-center justify-between">
          <button
            onClick={() => setView("main")}
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="size-3" />
            Back
          </button>
          <div className="flex items-center gap-1.5">
            {cards.length > 0 && (
              <button
                onClick={() => {
                  setCurrentIndex(0)
                  setIsFlipped(false)
                  setView("study")
                }}
                className="text-[10px] px-2 py-1 rounded-md bg-secondary text-foreground hover:bg-secondary/80 transition-colors font-medium"
              >
                Study
              </button>
            )}
          </div>
        </div>

        {/* Deck title */}
        <input
          type="text"
          value={deckTitle}
          onChange={(e) => setDeckTitle(e.target.value)}
          placeholder="Deck Title"
          className="w-full bg-transparent border-b border-border text-sm font-semibold text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-accent pb-1"
        />

        {/* AI Editor */}
        <div className="rounded-lg border border-border bg-secondary/40 p-2.5 flex flex-col gap-2">
          <div className="text-[10px] text-muted-foreground font-semibold flex items-center gap-1">
            <Sparkles className="size-3" />
            AI EDITOR
          </div>
          <textarea
            value={aiEditPrompt}
            onChange={(e) => setAiEditPrompt(e.target.value)}
            placeholder='Change these cards... (e.g. "Make them simpler" or "Translate to Spanish")'
            className="w-full px-2.5 py-1.5 rounded-md bg-card border border-border text-[11px] text-foreground placeholder:text-muted-foreground resize-none focus:outline-none focus:ring-1 focus:ring-ring/50"
            rows={2}
          />
          <button
            onClick={handleAiEdit}
            disabled={isAiEditing || !aiEditPrompt.trim()}
            className="w-full flex items-center justify-center gap-1 py-1.5 rounded-md bg-accent text-accent-foreground text-[10px] font-semibold hover:bg-accent/90 transition-colors disabled:opacity-50"
          >
            {isAiEditing ? (
              <>
                <Loader2 className="size-3 animate-spin" />
                AI is editing...
              </>
            ) : (
              "Apply AI Changes"
            )}
          </button>
        </div>

        {/* Card list */}
        {cards.map((c, i) => (
          <div
            key={i}
            className="rounded-lg border border-border bg-card p-2.5 flex flex-col gap-1.5 relative"
          >
            <button
              onClick={() => {
                const updated = [...cards]
                if (c.id) api.deleteFlashcard(c.id).catch(() => { })
                updated.splice(i, 1)
                setCards(updated)
              }}
              className="absolute top-2 right-2 text-muted-foreground hover:text-foreground transition-colors"
              aria-label="Remove card"
            >
              <X className="size-3" />
            </button>
            <textarea
              value={c.question}
              onChange={(e) => {
                const updated = [...cards]
                updated[i] = { ...updated[i], question: e.target.value }
                setCards(updated)
              }}
              placeholder="Question..."
              className="w-full bg-transparent border-none text-xs font-semibold text-foreground placeholder:text-muted-foreground resize-none focus:outline-none border-b border-border pb-1"
              rows={1}
            />
            <textarea
              value={c.answer}
              onChange={(e) => {
                const updated = [...cards]
                updated[i] = { ...updated[i], answer: e.target.value }
                setCards(updated)
              }}
              placeholder="Answer..."
              className="w-full bg-transparent border-none text-[11px] text-muted-foreground placeholder:text-muted-foreground/60 resize-none focus:outline-none"
              rows={2}
            />
          </div>
        ))}

        {/* Add card */}
        <button
          onClick={() =>
            setCards((prev) => [...prev, { question: "", answer: "" }])
          }
          className="flex items-center justify-center gap-1.5 py-2 rounded-lg border border-dashed border-border text-xs text-muted-foreground hover:text-foreground hover:border-foreground/30 transition-colors"
        >
          <Plus className="size-3" />
          Add Card
        </button>

        {/* Save */}
        <button
          onClick={handleSave}
          disabled={isSaving || cards.length === 0}
          className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition-colors disabled:opacity-50"
        >
          {isSaving ? (
            <>
              <Loader2 className="size-3.5 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Save className="size-3.5" />
              Save Learning Set
            </>
          )}
        </button>
      </div>
    </ScrollArea>
  )
}
