"use client"

import { useEffect, useState, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Play, Pause } from "lucide-react"
import * as Tone from "tone"

type PlayerState = "waiting" | "ready" | "playing" | "paused" | "error"

export default function MusicPlayer() {
  const [state, setState] = useState<PlayerState>("waiting")
  const [errorMessage, setErrorMessage] = useState<string>("")
  const [latestMessage, setLatestMessage] = useState<string>("Waiting for postMessage...")
  const songFunctionRef = useRef<(() => void) | null>(null)
  const timeoutRef = useRef<NodeJS.Timeout | null>(null)

  const formatMessage = (data: unknown): string => {
    if (typeof data === "string") {
      return data
    }

    try {
      return JSON.stringify(data, null, 2)
    } catch (error) {
      return String(data)
    }
  }

  useEffect(() => {
    // Set timeout for receiving song code
    timeoutRef.current = setTimeout(() => {
      setState((currentState) => {
        if (currentState === "waiting") {
          setErrorMessage("No song received. Please ensure the parent window is sending song code via postMessage.")
          return "error"
        }
        return currentState
      })
    }, 5000) // 5 seconds timeout

    // Listen for postMessage from parent window
    const handleMessage = async (event: MessageEvent) => {
      console.log("[v0] Received postMessage:", event.data)

      setLatestMessage(formatMessage(event.data))

      try {
        let { type, data } = event.data

        if (type === "data" && data) {
          console.log("[v0] Processing song code...")
          // Clear timeout since we received the code
          if (timeoutRef.current) {
            clearTimeout(timeoutRef.current)
            timeoutRef.current = null
          }

          let code = ""
          if (typeof data.output === "string") {
            code = JSON.parse(data.output);
          } else {
            code = data.output?.[0]?.message?.content || "";
          }
          code = code.replace("```javascript", "").replace("```", "");

          // Wrap the received code in a function
          console.log(code);
          const wrappedFunction = new Function("Tone", code)

          // Store the function
          songFunctionRef.current = () => wrappedFunction(Tone)

          setState("ready")
          console.log("[v0] Song loaded and ready to play")
        }
      } catch (error) {
        console.error("[v0] Error processing song code:", error)
        setState("error")
        setErrorMessage(`Error loading song: ${error instanceof Error ? error.message : "Unknown error"}`)
      }
    }

    window.addEventListener("message", handleMessage)

    // Send ready message to parent
    if (window.parent !== window) {
      window.parent.postMessage({ "type": "request-data" }, "*")
      console.log("[v0] Sent PLAYER_READY message to parent")
    }

    return () => {
      window.removeEventListener("message", handleMessage)
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }
    }
  }, []) // Removed state dependency - event listener should only be set up once on mount

  const handlePlay = async () => {
    try {
      // Start Tone.js audio context
      await Tone.start()
      console.log("[v0] Tone.js audio context started")

      // Execute the song function
      if (songFunctionRef.current) {
        songFunctionRef.current()
        setState("playing")

        // Start Tone.js transport
        Tone.Transport.start()
        console.log("[v0] Song playing")
      }
    } catch (error) {
      console.error("[v0] Error playing song:", error)
      setState("error")
      setErrorMessage(`Error playing song: ${error instanceof Error ? error.message : "Unknown error"}`)
    }
  }

  const handlePause = () => {
    try {
      Tone.Transport.pause()
      setState("paused")
      console.log("[v0] Song paused")
    } catch (error) {
      console.error("[v0] Error pausing song:", error)
    }
  }

  const handleResume = async () => {
    try {
      await Tone.start()
      Tone.Transport.start()
      setState("playing")
      console.log("[v0] Song resumed")
    } catch (error) {
      console.error("[v0] Error resuming song:", error)
    }
  }

  return (
    <div className="w-full max-w-md">
      <div className="bg-card border border-border rounded-lg p-8 flex flex-col items-center gap-6">
        {/* Status indicator */}
        <div className="text-center">
          {state === "waiting" && (
            <div className="flex flex-col items-center gap-2">
              <div className="w-3 h-3 bg-muted-foreground rounded-full animate-pulse" />
              <p className="text-sm text-muted-foreground">Waiting for song...</p>
            </div>
          )}

          {state === "ready" && (
            <div className="flex flex-col items-center gap-2">
              <div className="w-3 h-3 bg-primary rounded-full" />
              <p className="text-sm text-foreground">Ready to play</p>
            </div>
          )}

          {state === "playing" && (
            <div className="flex flex-col items-center gap-2">
              <div className="w-3 h-3 bg-primary rounded-full animate-pulse" />
              <p className="text-sm text-foreground">Playing...</p>
            </div>
          )}

          {state === "paused" && (
            <div className="flex flex-col items-center gap-2">
              <div className="w-3 h-3 bg-muted-foreground rounded-full" />
              <p className="text-sm text-muted-foreground">Paused</p>
            </div>
          )}

          {state === "error" && (
            <div className="flex flex-col items-center gap-2">
              <div className="w-3 h-3 bg-destructive rounded-full" />
              <p className="text-sm text-destructive-foreground">Error</p>
            </div>
          )}
        </div>

        {/* Play/Pause button */}
        <div className="flex gap-3">
          {(state === "ready" || state === "paused") && (
            <Button
              size="lg"
              onClick={state === "paused" ? handleResume : handlePlay}
              className="w-20 h-20 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground"
            >
              <Play className="w-8 h-8 ml-1" fill="currentColor" />
            </Button>
          )}

          {state === "playing" && (
            <Button
              size="lg"
              onClick={handlePause}
              className="w-20 h-20 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground"
            >
              <Pause className="w-8 h-8" fill="currentColor" />
            </Button>
          )}
        </div>

        {/* Error message */}
        {state === "error" && (
          <div className="bg-destructive/10 border border-destructive/20 rounded-md p-4 w-full">
            <p className="text-sm text-destructive-foreground text-center text-balance">{errorMessage}</p>
          </div>
        )}

        {/* Instructions for testing */}
        {state === "waiting" && (
          <div className="bg-muted/50 rounded-md p-4 w-full">
            <p className="text-xs text-muted-foreground text-center text-balance">
              This player expects to receive song code via postMessage from a parent window.
            </p>
          </div>
        )}
      </div>
      <pre className="mt-4 w-full overflow-x-auto rounded-md border border-border bg-muted/50 p-3 text-[8pt] text-muted-foreground whitespace-pre-wrap break-words">
        {latestMessage}
      </pre>
    </div>
  )
}
