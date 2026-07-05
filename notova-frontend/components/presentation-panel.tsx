"use client"

import { useState } from "react"
import {
    Presentation,
    Sparkles,
    Loader2,
    ExternalLink,
    PartyPopper,
} from "lucide-react"
import { ScrollArea } from "@/components/ui/scroll-area"
import { useNotova } from "@/lib/notova-context"
import * as api from "@/lib/api"

export function PresentationPanel() {
    const { selectedCourse, syncedModuleIds, setStatus } = useNotova()

    const [prompt, setPrompt] = useState("")
    const [isGenerating, setIsGenerating] = useState(false)
    const [resultUrl, setResultUrl] = useState<string | null>(null)

    const handleGenerate = async () => {
        if (!prompt.trim()) return
        setIsGenerating(true)
        setResultUrl(null)
        setStatus("Generating presentation...")

        try {
            const moduleIds =
                syncedModuleIds.length > 0 ? syncedModuleIds : ["1167587"]
            const data = await api.generatePresentation(
                selectedCourse.id,
                moduleIds,
                prompt
            )

            if (data.presentation_url) {
                setResultUrl(data.presentation_url)
                setStatus("Slides ready!")
            } else {
                setStatus("❌ Failed to create presentation")
            }
        } catch (err: any) {
            setStatus("❌ Presentation failed")
            console.error("Presentation error:", err)
        } finally {
            setIsGenerating(false)
        }
    }

    return (
        <ScrollArea className="h-full">
            <div className="p-4 flex flex-col gap-4">
                {/* Generate section */}
                <div className="rounded-xl border border-border bg-card p-3 flex flex-col gap-2.5">
                    <h3 className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                        <Presentation className="size-3.5 text-accent" />
                        AI Slide Generator
                    </h3>
                    <p className="text-[10px] text-muted-foreground leading-relaxed">
                        Generate a Google Slides presentation from your course materials.
                        Notova AI will create a structured, educational deck.
                    </p>
                    <textarea
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        placeholder="What topic should the slides cover? (e.g. 'Overview of the US Judicial System')"
                        className="w-full px-3 py-2 rounded-lg bg-secondary border border-border text-xs text-foreground placeholder:text-muted-foreground resize-none focus:outline-none focus:ring-2 focus:ring-ring/50"
                        rows={3}
                    />
                    <button
                        onClick={handleGenerate}
                        disabled={isGenerating || !prompt.trim()}
                        className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-accent text-accent-foreground text-xs font-semibold hover:bg-accent/90 transition-colors disabled:opacity-50"
                    >
                        {isGenerating ? (
                            <>
                                <Loader2 className="size-3.5 animate-spin" />
                                Building your deck...
                            </>
                        ) : (
                            <>
                                <Sparkles className="size-3.5" />
                                Create Google Slides
                            </>
                        )}
                    </button>
                </div>

                {/* Result */}
                {resultUrl && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 flex flex-col items-center gap-3 text-center">
                        <div className="flex items-center justify-center size-12 rounded-full bg-amber-100">
                            <PartyPopper className="size-6 text-amber-600" />
                        </div>
                        <div>
                            <p className="text-sm font-semibold text-amber-900">
                                Presentation Ready!
                            </p>
                            <p className="text-[11px] text-amber-700 mt-1">
                                Your deck has been created and saved to your Google Drive.
                            </p>
                        </div>
                        <a
                            href={resultUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-accent text-accent-foreground text-xs font-semibold hover:bg-accent/90 transition-colors"
                        >
                            <ExternalLink className="size-3.5" />
                            Open Presentation
                        </a>
                    </div>
                )}

                {/* Info */}
                <div className="rounded-xl border border-border bg-secondary/30 p-3 flex flex-col gap-2">
                    <h4 className="text-[11px] font-semibold text-foreground">
                        How it works
                    </h4>
                    <ul className="text-[10px] text-muted-foreground space-y-1.5 leading-relaxed">
                        <li className="flex items-start gap-2">
                            <span className="flex items-center justify-center size-4 rounded-full bg-accent/10 text-accent text-[9px] font-bold shrink-0 mt-0.5">
                                1
                            </span>
                            Notova AI retrieves relevant context from your synced course materials
                        </li>
                        <li className="flex items-start gap-2">
                            <span className="flex items-center justify-center size-4 rounded-full bg-accent/10 text-accent text-[9px] font-bold shrink-0 mt-0.5">
                                2
                            </span>
                            Gemini generates a structured slide blueprint (title, bullets, visuals)
                        </li>
                        <li className="flex items-start gap-2">
                            <span className="flex items-center justify-center size-4 rounded-full bg-accent/10 text-accent text-[9px] font-bold shrink-0 mt-0.5">
                                3
                            </span>
                            Google Apps Script builds the actual Slides deck in your Drive
                        </li>
                    </ul>
                </div>
            </div>
        </ScrollArea>
    )
}
