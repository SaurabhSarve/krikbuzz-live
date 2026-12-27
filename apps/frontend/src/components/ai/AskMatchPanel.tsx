import React, { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Mic, Send, Sparkles } from "lucide-react";
import { api } from "../../lib/api";
import { Button, Input } from "../ui/Primitives";

interface QAEntry {
  question: string;
  answer: string;
  provider?: string;
}

const SUGGESTIONS = [
  "Who is the top scorer?",
  "What is the current run rate?",
  "How many wickets have fallen?",
  "Who is the current bowler?",
  "What was the last ball?",
  "What is the current partnership?",
];

export function AskMatchPanel({ matchId }: { matchId: string }) {
  const [question, setQuestion] = useState("");
  const [history, setHistory] = useState<QAEntry[]>([]);
  const [listening, setListening] = useState(false);

  const askMutation = useMutation({
    mutationFn: (q: string) => api.askMatch(matchId, q),
    onSuccess: (res, q) => {
      setHistory((prev) => [{ question: q, answer: res.answer, provider: res.provider }, ...prev]);
      setQuestion("");
    },
    onError: () => {
      setHistory((prev) => [
        { question, answer: "Unable to query match AI right now. Please try again." },
        ...prev,
      ]);
    },
  });

  const handleAsk = (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    askMutation.mutate(trimmed);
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
          setQuestion(transcript);
          handleAsk(transcript);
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
    <div className="kb-card p-5 sm:p-6">
      <div className="flex items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
          <Sparkles className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-base font-bold text-white">Ask the Match AI</h2>
          <p className="text-xs text-slate-400">
            Every number is fetched directly from PostgreSQL and fact-checked.
          </p>
        </div>
      </div>

      {/* Prompt Chips */}
      <div className="mt-4 flex flex-wrap gap-2">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => handleAsk(s)}
            className="kb-focus rounded-full border border-slate-700/80 bg-navy-950/70 px-3 py-1.5 text-xs text-slate-300 transition-colors hover:border-emerald-500/50 hover:text-emerald-300"
          >
            {s}
          </button>
        ))}
      </div>

      {/* Query Form */}
      <form
        onSubmit={(e: React.FormEvent) => {
          e.preventDefault();
          handleAsk(question);
        }}
        className="mt-4 flex gap-2"
      >
        <Input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask anything about this match…"
          maxLength={300}
          aria-label="Ask the match question"
        />
        {supportsVoice && (
          <Button
            type="button"
            variant="secondary"
            onClick={handleVoiceInput}
            title="Voice Ask"
            aria-label="Ask with voice"
            className={listening ? "border-emerald-400 text-emerald-300" : ""}
          >
            <Mic className="h-4 w-4" />
          </Button>
        )}
        <Button type="submit" loading={askMutation.isPending} disabled={!question.trim()}>
          <Send className="h-4 w-4" />
        </Button>
      </form>

      {/* Answers Feed */}
      <div className="mt-5 space-y-3">
        {history.map((item, idx) => (
          <div
            key={idx}
            className="rounded-xl border border-slate-800 bg-navy-950/70 p-4 space-y-2"
          >
            <div className="text-xs font-semibold text-emerald-300">Q: {item.question}</div>
            <p className="text-sm leading-relaxed text-slate-100">{item.answer}</p>
            {item.provider && (
              <div className="text-[10px] uppercase tracking-wider text-slate-500">
                Source: {item.provider === "gemini" ? "Gemini (fact-verified)" : "Verified DB facts"}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
