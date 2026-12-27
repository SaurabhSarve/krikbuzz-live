import React, { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import {
  Check,
  Copy,
  Database,
  Mic,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react";
import { api } from "../../lib/api";
import { useToast } from "../../context/ToastContext";
import { Button, Input } from "../ui/Primitives";
import { ConfirmDialog } from "../ui/ConfirmDialog";

interface ChatTurn {
  id: string;
  question: string;
  answer?: string;
  provider?: string;
  error?: boolean;
  ts: string;
}

const SUGGESTIONS = [
  "Who is dominating this match?",
  "Who is the top scorer?",
  "What happened in the last over?",
  "What does the team need to win?",
  "Summarize the current innings.",
  "Which bowler has the most wickets?",
];

export function AskMatchPanel({ matchId }: { matchId: string }) {
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [question, setQuestion] = useState("");
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const inFlightRef = useRef(false);
  const autoAskedRef = useRef<string | null>(null);

  const askMutation = useMutation({
    mutationFn: (payload: { id: string; q: string }) => api.askMatch(matchId, payload.q),
    onSuccess: (res, vars) => {
      inFlightRef.current = false;
      setTurns((prev) =>
        prev.map((t) =>
          t.id === vars.id
            ? { ...t, answer: res.answer, provider: res.provider, error: false }
            : t
        )
      );
    },
    onError: (_err, vars) => {
      inFlightRef.current = false;
      setTurns((prev) =>
        prev.map((t) =>
          t.id === vars.id
            ? {
                ...t,
                answer: "Could not reach Match AI right now. Check your connection and retry.",
                error: true,
              }
            : t
        )
      );
    },
  });

  const submitQuestion = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed || inFlightRef.current || askMutation.isPending) return;
    inFlightRef.current = true;
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setTurns((prev) => [...prev, { id, question: trimmed, ts: new Date().toISOString() }]);
    setQuestion("");
    askMutation.mutate({ id, q: trimmed });
  };

  // Support deep-linked prompts from Homepage Ask AI Spotlight (/ask?q=...)
  useEffect(() => {
    const qParam = searchParams.get("q")?.trim();
    if (qParam && autoAskedRef.current !== qParam) {
      autoAskedRef.current = qParam;
      submitQuestion(qParam);
      const next = new URLSearchParams(searchParams);
      next.delete("q");
      setSearchParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const retryTurn = (turn: ChatTurn) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setTurns((prev) =>
      prev.map((t) => (t.id === turn.id ? { ...t, answer: undefined, error: false } : t))
    );
    askMutation.mutate({ id: turn.id, q: turn.question });
  };

  const copyAnswer = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      showToast({ tone: "success", title: "Copied answer to clipboard" });
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      showToast({ tone: "error", title: "Unable to copy text" });
    }
  };

  const handleVoiceInput = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
    if (!SpeechRec) return;

    try {
      const rec = new SpeechRec() as {
        lang: string;
        start: () => void;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
      };
      rec.lang = "en-US";
      setListening(true);
      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript;
        if (transcript) {
          submitQuestion(transcript);
        }
      };
      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const supportsVoice =
    typeof window !== "undefined" &&
    ("SpeechRecognition" in window || "webkitSpeechRecognition" in window);

  return (
    <div className="kb-card flex min-h-[540px] flex-col overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] bg-navy-950/60 px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white">Ask the Match AI</h2>
            <p className="text-[11px] text-slate-400">
              Answers are grounded strictly in live PostgreSQL match data.
            </p>
          </div>
        </div>

        {turns.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setConfirmClearOpen(true)}
            aria-label="Clear conversation"
          >
            <Trash2 className="h-3.5 w-3.5" /> Clear
          </Button>
        )}
      </div>

      {/* Message Stream */}
      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
        {/* Welcome state */}
        {turns.length === 0 && (
          <div className="mx-auto max-w-xl py-4 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-accent/25 bg-accent-muted text-accent">
              <Sparkles className="h-6 w-6" />
            </div>
            <h3 className="text-base font-bold text-white">
              Ask anything about this match
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              Every statistic is queried directly from the scorecard database and fact-checked.
              Out-of-scope questions are refused transparently.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => submitQuestion(s)}
                  className="kb-focus min-h-[38px] rounded-full border border-white/10 bg-navy-950/80 px-3.5 py-1.5 text-xs font-medium text-slate-200 transition-all hover:border-accent/50 hover:text-accent"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Turns */}
        {turns.map((turn) => (
          <div key={turn.id} className="space-y-2.5">
            {/* User bubble */}
            <div className="flex justify-end">
              <div className="max-w-[85%] rounded-2xl rounded-tr-sm border border-accent/25 bg-accent-muted px-4 py-2.5 text-sm text-white">
                {turn.question}
              </div>
            </div>

            {/* AI bubble */}
            <div className="flex justify-start">
              <div className="max-w-[88%] rounded-2xl rounded-tl-sm border border-white/[0.08] bg-navy-950/90 px-4 py-3 text-sm">
                {!turn.answer ? (
                  <div className="flex items-center gap-2 text-xs text-slate-400" aria-live="polite">
                    <span className="flex gap-1">
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-cyan-400 [animation-delay:0ms]" />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-cyan-400 [animation-delay:140ms]" />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-cyan-400 [animation-delay:280ms]" />
                    </span>
                    Checking live scorecard facts…
                  </div>
                ) : (
                  <>
                    <p
                      className={`leading-relaxed ${
                        turn.error ? "text-rose-300" : "text-slate-100"
                      }`}
                    >
                      {turn.answer}
                    </p>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2 text-[10px]">
                      <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider text-slate-400">
                        {turn.provider === "gemini" ? (
                          <>
                            <Sparkles className="h-3 w-3 text-cyan-400" />
                            AI-phrased · Fact-verified against DB
                          </>
                        ) : (
                          <>
                            <Database className="h-3 w-3 text-accent" />
                            Verified scorecard data
                          </>
                        )}
                      </span>

                      <div className="flex items-center gap-1">
                        {turn.error ? (
                          <button
                            type="button"
                            onClick={() => retryTurn(turn)}
                            className="kb-focus inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold text-accent hover:bg-white/[0.06]"
                          >
                            <RotateCcw className="h-3 w-3" /> Retry
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void copyAnswer(turn.id, turn.answer!)}
                            aria-label="Copy answer"
                            className="kb-focus inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold text-slate-400 hover:bg-white/[0.06] hover:text-white"
                          >
                            {copiedId === turn.id ? (
                              <>
                                <Check className="h-3 w-3 text-accent" /> Copied
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" /> Copy
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Quick Chips when chatting */}
      {turns.length > 0 && (
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar border-t border-white/[0.06] bg-navy-950/30 px-4 py-2">
          {SUGGESTIONS.slice(0, 4).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => submitQuestion(s)}
              className="kb-focus shrink-0 rounded-full border border-white/10 bg-navy-900 px-3 py-1 text-[11px] text-slate-300 transition-colors hover:border-accent/50 hover:text-accent"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={(e: React.FormEvent) => {
          e.preventDefault();
          submitQuestion(question);
        }}
        className="flex gap-2 border-t border-white/[0.07] bg-navy-950/75 p-4"
      >
        <Input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about score, top scorer, wickets, run rate…"
          maxLength={300}
          aria-label="Ask the match question"
        />
        {supportsVoice && (
          <Button
            type="button"
            variant="secondary"
            onClick={handleVoiceInput}
            aria-label="Ask with voice"
            title="Voice input"
            className={listening ? "border-accent text-accent" : ""}
          >
            <Mic className="h-4 w-4" />
          </Button>
        )}
        <Button
          type="submit"
          loading={askMutation.isPending}
          disabled={!question.trim()}
          aria-label="Send question"
        >
          <Send className="h-4 w-4" />
        </Button>
      </form>

      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear conversation?"
        description="This clears your visible question history in this panel. Server-side match data is not affected."
        confirmLabel="Clear Chat"
        onConfirm={() => {
          setTurns([]);
          showToast({ tone: "info", title: "Conversation cleared" });
        }}
        onClose={() => setConfirmClearOpen(false)}
      />
    </div>
  );
}
