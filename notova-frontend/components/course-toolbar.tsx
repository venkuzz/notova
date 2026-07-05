"use client"

import { useState, useRef, useEffect } from "react"
import {
  ChevronDown,
  BookOpen,
  RefreshCw,
  FolderOpen,
  Check,
  Rocket,
  Loader2,
} from "lucide-react"
import { useNotova } from "@/lib/notova-context"
import { ScrollArea } from "@/components/ui/scroll-area"

export function CourseToolbar() {
  const {
    courses,
    selectedCourse,
    setSelectedCourse,
    modules,
    syncModule,
    syncAllModules,
    refreshModules,
    isLoadingModules,
  } = useNotova()

  const [courseOpen, setCourseOpen] = useState(false)
  const [syncOpen, setSyncOpen] = useState(false)
  const courseRef = useRef<HTMLDivElement>(null)
  const syncRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (courseRef.current && !courseRef.current.contains(e.target as Node)) {
        setCourseOpen(false)
      }
      if (syncRef.current && !syncRef.current.contains(e.target as Node)) {
        setSyncOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  const handleSelectCourse = (course: typeof selectedCourse) => {
    setSelectedCourse(course)
    setCourseOpen(false)
  }

  const pendingCount = modules.filter((m) => !m.isSynced && !m.isSyncing).length
  const syncedCount = modules.filter((m) => m.isSynced).length
  const syncingCount = modules.filter((m) => m.isSyncing).length

  return (
    <div className="flex items-center gap-1.5 px-3 py-2 border-b border-border bg-secondary/40">
      {/* Course selector dropdown */}
      <div ref={courseRef} className="relative flex-1 min-w-0">
        <button
          onClick={() => {
            setCourseOpen(!courseOpen)
            setSyncOpen(false)
          }}
          className="flex items-center gap-2 w-full px-2.5 py-1.5 rounded-lg border border-border bg-card text-foreground hover:bg-secondary transition-colors"
        >
          <div
            className="size-2.5 rounded-full shrink-0"
            style={{ backgroundColor: selectedCourse.color }}
          />
          <span className="text-[11px] font-semibold truncate flex-1 text-left">
            {selectedCourse.name}
          </span>
          <ChevronDown
            className={`size-3 text-muted-foreground shrink-0 transition-transform ${courseOpen ? "rotate-180" : ""}`}
          />
        </button>

        {courseOpen && (
          <div className="absolute top-full left-0 min-w-[320px] mt-1 rounded-lg border border-border bg-card shadow-lg z-50 flex flex-col overflow-hidden">
            <div className="px-3 py-2 border-b border-border shrink-0">
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                Your Courses
              </span>
            </div>
            <div className="max-h-[300px] overflow-y-auto">
              {courses.map((course) => (
                <button
                  key={course.id}
                  onClick={() => handleSelectCourse(course)}
                  className={`flex items-center gap-2.5 w-full px-3 py-2.5 text-left border-b border-border/30 last:border-0 hover:bg-secondary/60 transition-colors ${selectedCourse.id === course.id ? "bg-secondary/40" : ""
                    }`}
                >
                  <div
                    className="size-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: course.color }}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-semibold text-foreground leading-snug">
                      {course.name}
                    </p>
                    <p className="text-[9px] text-muted-foreground mt-0.5">{course.code}</p>
                  </div>
                  {selectedCourse.id === course.id && (
                    <Check className="size-3 text-accent shrink-0 ml-2" />
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

      </div>

      {/* Module sync status dropdown */}
      <div ref={syncRef} className="relative shrink-0">
        <button
          onClick={() => {
            setSyncOpen(!syncOpen)
            setCourseOpen(false)
          }}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-border bg-card text-foreground hover:bg-secondary transition-colors"
        >
          <FolderOpen className="size-3 text-accent" />
          <span className="text-[11px] font-semibold">Modules</span>
          {pendingCount > 0 && (
            <span className="flex items-center justify-center size-4 rounded-full bg-[#d4873f]/15 text-[9px] font-bold text-[#d4873f]">
              {pendingCount}
            </span>
          )}
          <ChevronDown
            className={`size-3 text-muted-foreground transition-transform ${syncOpen ? "rotate-180" : ""}`}
          />
        </button>

        {syncOpen && (
          <div className="absolute top-full right-0 mt-1 w-64 rounded-lg border border-border bg-card shadow-lg z-50 overflow-hidden">
            <div className="flex items-center gap-2 px-3 py-2.5 border-b border-border">
              <FolderOpen className="size-3.5 text-accent" />
              <span className="text-[11px] font-bold text-foreground">
                Module Sync Status
              </span>
              {syncedCount === modules.length && modules.length > 0 && (
                <span className="ml-auto text-[9px] font-semibold text-emerald-600 bg-emerald-500/10 px-1.5 py-0.5 rounded-full">
                  All synced
                </span>
              )}
              <button
                onClick={() => refreshModules()}
                className="ml-auto flex items-center justify-center size-5 rounded-md hover:bg-secondary transition-colors"
                aria-label="Refresh module status"
              >
                <RefreshCw className={`size-3 text-muted-foreground ${isLoadingModules ? "animate-spin" : ""}`} />
              </button>
            </div>

            <div className="max-h-48 overflow-y-auto">
              {isLoadingModules && modules.length === 0 && (
                <div className="text-center text-[11px] text-muted-foreground py-4">
                  Loading modules...
                </div>
              )}
              {!isLoadingModules && modules.length === 0 && (
                <div className="text-center text-[11px] text-muted-foreground py-4">
                  No modules found. Are you logged into Canvas?
                </div>
              )}
              {modules.map((mod) => (
                <div
                  key={mod.id}
                  className="flex items-center justify-between px-3 py-2.5 border-b border-border/50 last:border-0"
                >
                  <span className="text-[11px] text-foreground font-medium truncate flex-1 mr-3">
                    {mod.name}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    {mod.isSynced && (
                      <span className="text-[10px] font-semibold text-emerald-600">
                        Synced
                      </span>
                    )}
                    {!mod.isSynced && !mod.isSyncing && (
                      <span className="text-[10px] font-semibold text-[#d4873f]">
                        Pending
                      </span>
                    )}
                    {mod.isSyncing && (
                      <span className="text-[10px] font-semibold text-accent">
                        Syncing
                      </span>
                    )}

                    {!mod.isSynced && !mod.isSyncing && (
                      <button
                        onClick={() => syncModule(mod.id, mod.name)}
                        className="flex items-center justify-center size-5 rounded-md hover:bg-secondary transition-colors"
                        aria-label={`Sync ${mod.name}`}
                      >
                        <RefreshCw className="size-3 text-muted-foreground" />
                      </button>
                    )}
                    {mod.isSyncing && (
                      <Loader2 className="size-3 text-accent animate-spin" />
                    )}
                    {mod.isSynced && (
                      <Check className="size-3 text-emerald-600" />
                    )}
                  </div>
                </div>
              ))}
            </div>

            {pendingCount > 0 && (
              <div className="flex items-center gap-2 p-2 border-t border-border">
                <button
                  onClick={() => {
                    const first = modules.find((m) => !m.isSynced && !m.isSyncing)
                    if (first) syncModule(first.id, first.name)
                  }}
                  className="flex items-center justify-center gap-1.5 flex-1 py-1.5 rounded-lg border border-border bg-card text-foreground text-[10px] font-semibold hover:bg-secondary transition-colors"
                >
                  <Rocket className="size-3" />
                  Sync Current
                </button>
                <button
                  onClick={syncAllModules}
                  className="flex items-center justify-center flex-1 py-1.5 rounded-lg bg-accent text-accent-foreground text-[10px] font-semibold hover:bg-accent/90 transition-colors"
                >
                  All
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
