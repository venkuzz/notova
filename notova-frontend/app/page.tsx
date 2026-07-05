"use client"

import { Layers, GitBranch, MessageCircle, Presentation, BookOpen } from "lucide-react"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { ExtensionHeader } from "@/components/extension-header"
import { CourseToolbar } from "@/components/course-toolbar"
import { FlashcardPanel } from "@/components/flashcard-panel"
import { MindmapPanel } from "@/components/mindmap-panel"
import { ChatPanel } from "@/components/chat-panel"
import { PresentationPanel } from "@/components/presentation-panel"
import { StudyGuidePanel } from "@/components/study-guide-panel"
import { NotovaProvider, useNotova } from "@/lib/notova-context"

function StatusBar() {
  const { status } = useNotova()
  return (
    <div className="px-3 py-1 text-center text-[10px] text-muted-foreground border-t border-border bg-secondary/30 shrink-0">
      {status}
    </div>
  )
}

function AppShell() {
  const tabTriggerClass =
    "flex-1 h-full rounded-none border-b-2 border-transparent data-[state=active]:border-b-accent data-[state=active]:bg-transparent data-[state=active]:text-accent data-[state=active]:shadow-none text-muted-foreground text-[10px] font-semibold gap-1 transition-all"

  return (
    <main className="flex flex-col w-full h-screen h-[100dvh] bg-background">
      {/* Chrome extension frame */}
      <div className="relative flex-1 w-full flex flex-col overflow-hidden bg-background">
        {/* Header */}
        <ExtensionHeader />

        {/* Course & module toolbar */}
        <CourseToolbar />

        {/* Tabbed content area */}
        <Tabs defaultValue="assistant" className="flex flex-col flex-1 min-h-0">
          <TabsList className="w-full h-10 rounded-none bg-secondary border-b border-border p-0 gap-0">
            <TabsTrigger value="assistant" className={tabTriggerClass}>
              <MessageCircle className="size-3.5" />
              Chat
            </TabsTrigger>
            <TabsTrigger value="flashcards" className={tabTriggerClass}>
              <Layers className="size-3.5" />
              Cards
            </TabsTrigger>
            <TabsTrigger value="mindmaps" className={tabTriggerClass}>
              <GitBranch className="size-3.5" />
              Maps
            </TabsTrigger>
            <TabsTrigger value="slides" className={tabTriggerClass}>
              <Presentation className="size-3.5" />
              Slides
            </TabsTrigger>
            <TabsTrigger value="study" className={tabTriggerClass}>
              <BookOpen className="size-3.5" />
              Study
            </TabsTrigger>
          </TabsList>

          <TabsContent value="assistant" className="flex-1 min-h-0 mt-0">
            <ChatPanel />
          </TabsContent>
          <TabsContent value="flashcards" className="flex-1 min-h-0 mt-0">
            <FlashcardPanel />
          </TabsContent>
          <TabsContent value="mindmaps" className="flex-1 min-h-0 mt-0">
            <MindmapPanel />
          </TabsContent>
          <TabsContent value="slides" className="flex-1 min-h-0 mt-0">
            <PresentationPanel />
          </TabsContent>
          <TabsContent value="study" className="flex-1 min-h-0 mt-0">
            <StudyGuidePanel />
          </TabsContent>
        </Tabs>

        {/* Status bar */}
        <StatusBar />
      </div>
    </main>
  )
}

export default function Home() {
  return (
    <NotovaProvider>
      <AppShell />
    </NotovaProvider>
  )
}
