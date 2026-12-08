"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  LANGUAGES,
  SAMPLE_KIT,
  captionLength,
  kitFromDashboard,
  whatsappShareUrl,
  type LanguageKey,
  type LanguageKit,
} from "@/lib/local-kit";
import { SAMPLE_INPUT } from "@/lib/sample";
import {
  getWorkspace,
  seedDemoWorkspace,
  useWorkspace,
  writeWorkspace,
} from "@/lib/workspace";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Notice,
  PageHeader,
  Panel,
  SampleBadge,
} from "@/components/workspace/ui";

const MAX_CAPTION = 2200;

export default function ContentPage() {
  const workspace = useWorkspace();
  const [kit, setKit] = useState<LanguageKit>(SAMPLE_KIT);
  const [language, setLanguage] = useState<LanguageKey>("english");
  const [copied, setCopied] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const current = getWorkspace();
    setKit(
      current.kit ??
        (current.dashboard ? kitFromDashboard(current.dashboard) : SAMPLE_KIT)
    );
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(""), 1800);
    return () => clearTimeout(timer);
  }, [copied]);

  const isSamplePlan =
    workspace.dashboard !== null && workspace.input.trim() === SAMPLE_INPUT.trim();
  const preparedTranslations = workspace.kit === null;
  const active = LANGUAGES.find((item) => item.key === language) ?? LANGUAGES[0];
  const captions = kit[language];

  function persist(next: LanguageKit) {
    setKit(next);
    writeWorkspace((current) => ({ ...current, kit: next }));
  }

  function updateCaption(index: number, value: string) {
    persist({
      ...kit,
      [language]: kit[language].map((caption, i) => (i === index ? value.slice(0, MAX_CAPTION) : caption)),
    });
  }

  function addCaption() {
    persist({ ...kit, [language]: [...kit[language], ""].slice(0, 10) });
  }

  function removeCaption(index: number) {
    persist({ ...kit, [language]: kit[language].filter((_, i) => i !== index) });
  }

  function loadFromPlan() {
    if (!workspace.dashboard) return;
    persist(kitFromDashboard(workspace.dashboard, kit));
  }

  async function copyCaption(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
    } catch {
      setCopied("");
    }
  }

  if (!loaded) {
    return (
      <div className="space-y-6">
        <PageHeader
          kicker="Content"
          title="Local-language kit"
          description="Loading your saved captions…"
        />
        <Panel className="h-40 animate-pulse" aria-hidden />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Content"
        title="Say it in three languages"
        description="Editable captions in English, Hindi and Kannada. Copy one, or open a WhatsApp draft. Nothing is ever sent automatically."
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={loadFromPlan}
              disabled={!workspace.dashboard}
              className="h-10 rounded-full px-5 text-sm"
            >
              Load captions from plan
            </Button>
            <Link
              href="/analytics"
              className="inline-flex h-10 items-center rounded-full border border-border px-5 text-sm font-medium text-foreground transition-colors hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Measure results
            </Link>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        {isSamplePlan ? <SampleBadge label="Sample captions" /> : null}
        {preparedTranslations ? <SampleBadge label="Prepared sample translations" /> : null}
        <p className="text-xs text-muted-foreground">
          Hindi and Kannada start from prepared samples. Edit them before posting.
        </p>
      </div>

      <Panel className="space-y-4">
        <div
          className="flex flex-wrap gap-1 rounded-full bg-secondary/50 p-1"
          role="tablist"
          aria-label="Caption language"
        >
          {LANGUAGES.map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={language === item.key}
              onClick={() => setLanguage(item.key)}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                language === item.key
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              } ${item.fontClass}`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {language !== "english" ? (
          <Notice tone="warn">
            This translation starts as prepared sample copy, not a verified market message. Edit
            it and the change is saved in this browser.
          </Notice>
        ) : null}

        <div className="space-y-4" role="tabpanel" aria-label={`${active.label} captions`}>
          {captions.length === 0 ? (
            <Notice tone="info">No captions in this language yet. Add one below.</Notice>
          ) : (
            captions.map((caption, index) => {
              const id = `${language}-${index}`;
              return (
                <article
                  key={id}
                  className="space-y-3 rounded-2xl border border-border/70 bg-background/40 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                      Caption {index + 1}
                    </span>
                    <span className="text-[11px] tabular-nums text-muted-foreground">
                      {captionLength(caption)}/{MAX_CAPTION}
                    </span>
                  </div>
                  <Textarea
                    aria-label={`${active.label} caption ${index + 1}`}
                    value={caption}
                    onChange={(e) => updateCaption(index, e.target.value)}
                    rows={4}
                    maxLength={MAX_CAPTION}
                    className={`rounded-xl border-border bg-background/60 leading-relaxed ${active.fontClass}`}
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => copyCaption(id, caption)}
                      disabled={!caption.trim()}
                      className="h-9 rounded-full px-4 text-sm"
                    >
                      {copied === id ? "Copied" : "Copy caption"}
                    </Button>
                    <a
                      href={whatsappShareUrl(caption)}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-disabled={!caption.trim()}
                      onClick={(event) => {
                        if (!caption.trim()) event.preventDefault();
                      }}
                      className={`inline-flex h-9 items-center rounded-full border px-4 text-sm font-medium transition-colors ${
                        caption.trim()
                          ? "border-primary/40 text-primary hover:bg-primary/10"
                          : "pointer-events-none border-border text-muted-foreground opacity-50"
                      }`}
                    >
                      Open WhatsApp draft
                    </a>
                    <button
                      type="button"
                      onClick={() => removeCaption(index)}
                      className="rounded-full px-2 py-1 text-xs text-muted-foreground underline-offset-2 hover:text-destructive hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      Remove
                    </button>
                  </div>
                </article>
              );
            })
          )}

          <Button
            type="button"
            onClick={addCaption}
            disabled={captions.length >= 10}
            className="h-10 rounded-full px-5 text-sm font-bold"
          >
            Add {active.label} caption
          </Button>
        </div>
      </Panel>

      <Panel className="space-y-3 text-sm leading-relaxed text-muted-foreground">
        <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-foreground">
          Sharing rules
        </h2>
        <p>
          The WhatsApp link opens a draft with the text already encoded. It never posts or sends
          on its own, and nothing leaves this browser until you press send in WhatsApp.
        </p>
        <p>
          The Devanagari and Kannada views use a local font fallback, so the captions remain
          readable even when a web font is unavailable.
        </p>
        {!workspace.dashboard ? (
          <Button
            type="button"
            onClick={seedDemoWorkspace}
            className="h-9 rounded-full px-4 text-sm font-bold"
          >
            Load sample workspace
          </Button>
        ) : null}
      </Panel>
    </div>
  );
}
