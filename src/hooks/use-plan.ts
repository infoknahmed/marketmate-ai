"use client";

import { useCallback, useEffect, useState } from "react";
import { SAMPLE_INPUT } from "@/lib/sample";
import { FALLBACK } from "@/lib/fallback";
import type { Dashboard } from "@/lib/types";

const STAGES = [
  "Profiling your business...",
  "Finding your customer groups...",
  "Writing captions...",
  "Designing campaigns and offers...",
  "Scoring your marketing health...",
];

export { STAGES };

export function usePlan() {
  const [input, setInput] = useState("");
  const [data, setData] = useState<Dashboard | null>(null);
  const [source, setSource] = useState<"live" | "saved">("live");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [stage, setStage] = useState(0);
  const [lastInput, setLastInput] = useState("");

  useEffect(() => {
    if (!loading) return;
    const id = setInterval(() => setStage((s) => Math.min(s + 1, STAGES.length - 1)), 3500);
    return () => clearInterval(id);
  }, [loading]);

  const run = useCallback(async (text: string) => {
    if (!text.trim() || loading) return;
    setLastInput(text);
    setLoading(true);
    setError("");
    setData(null);
    setStage(0);

    const isSample = text.trim() === SAMPLE_INPUT.trim();
    const params = new URLSearchParams(window.location.search);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 26000);

    try {
      // ?demo=1 skips the network for the sample business
      if (params.has("demo") && isSample) {
        await new Promise((r) => setTimeout(r, 800));
        setData(FALLBACK);
        setSource("saved");
        return;
      }

      const r = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: text }),
        signal: ctrl.signal,
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "Request failed");
      setData(j.data as Dashboard);
      setSource(j.source === "saved" ? "saved" : "live");

      // ?capture=1 copies a real live result so you can paste it into fallback.ts
      if (j.source === "live" && params.has("capture")) {
        navigator.clipboard?.writeText(JSON.stringify(j.data, null, 2))?.catch(() => {});
      }
    } catch {
      if (isSample) {
        setData(FALLBACK);
        setSource("saved");
      } else {
        setError("Can't reach the AI right now. Check your connection, or load the sample business.");
      }
    } finally {
      clearTimeout(timer);
      setLoading(false);
    }
  }, [loading]);

  const loadSample = useCallback(() => {
    setInput(SAMPLE_INPUT);
  }, []);

  return {
    input,
    setInput,
    data,
    setData,
    source,
    setSource,
    loading,
    stage,
    error,
    setError,
    lastInput,
    setLastInput,
    run,
    loadSample,
  };
}