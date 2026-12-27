import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Send, ShieldCheck } from "lucide-react";
import { api, ApiError } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import type { ChatMessageItem } from "../../lib/types";
import { Button, Input } from "../ui/Primitives";

export function ChatPanel({
  matchId,
  liveMessages,
}: {
  matchId: string;
  liveMessages: ChatMessageItem[];
}) {
  const { user } = useAuth();
  const [text, setText] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const historyQuery = useQuery({
    queryKey: ["chat", matchId],
    queryFn: () => api.getChatHistory(matchId),
  });

  const combinedMessages = useMemo(() => {
    const map = new Map<string, ChatMessageItem>();
    for (const m of historyQuery.data?.messages ?? []) map.set(m.id, m);
    for (const m of liveMessages) map.set(m.id, m);
    return Array.from(map.values()).sort(
      (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)
    );
  }, [historyQuery.data?.messages, liveMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [combinedMessages.length]);

  const sendMutation = useMutation({
    mutationFn: (msgText: string) => api.postChat(matchId, msgText),
    onSuccess: () => {
      setText("");
      setErrorMsg(null);
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        if (err.status === 422) {
          setErrorMsg(`Moderated: ${err.message}`);
          return;
        }
        if (err.status === 429) {
          setErrorMsg("Slow down: max 5 messages every 10 seconds.");
          return;
        }
        setErrorMsg(err.message);
      } else {
        setErrorMsg("Failed to send message.");
      }
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    sendMutation.mutate(trimmed);
  };

  return (
    <div className="kb-card flex h-[540px] flex-col overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-800 bg-navy-950/60 px-5 py-3.5">
        <div>
          <h2 className="text-sm font-bold text-white">Live Fan Chat</h2>
          <p className="text-[11px] text-slate-400">
            5 msgs / 10s limit · AI-moderated community
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-semibold text-emerald-300">
          <ShieldCheck className="h-3 w-3" /> Safe Chat
        </span>
      </div>

      {/* Message Stream */}
      <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4" aria-live="polite">
        {combinedMessages.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-slate-500">
            No messages yet — kick off the match banter!
          </div>
        ) : (
          combinedMessages.map((msg) => {
            const isOwn = user?.id === msg.userId;
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isOwn ? "items-end" : "items-start"}`}
              >
                <div className="mb-1 flex items-center gap-1.5 text-[11px]">
                  <span className="font-semibold text-slate-300">{msg.username}</span>
                  {msg.role === "admin" && (
                    <span className="rounded bg-amber-500/20 px-1 py-0.5 text-[9px] font-bold uppercase text-amber-300">
                      Admin
                    </span>
                  )}
                  <span className="text-slate-600">
                    {new Date(msg.createdAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <div
                  className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${
                    isOwn
                      ? "bg-emerald-500/20 text-emerald-50 border border-emerald-500/30"
                      : "bg-navy-800 text-slate-200 border border-slate-700/70"
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input Area */}
      <div className="border-t border-slate-800 bg-navy-950/70 p-4">
        {errorMsg && (
          <div
            role="alert"
            className="mb-2.5 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
          >
            {errorMsg}
          </div>
        )}

        {user ? (
          <form onSubmit={handleSubmit} className="flex gap-2">
            <Input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="React to the latest ball…"
              maxLength={280}
              aria-label="Chat message"
            />
            <Button
              type="submit"
              loading={sendMutation.isPending}
              disabled={!text.trim()}
              aria-label="Send message"
            >
              <Send className="h-4 w-4" />
            </Button>
          </form>
        ) : (
          <div className="flex items-center justify-between gap-3 text-xs text-slate-400">
            <span>Sign in to join the live match chat.</span>
            <Link to="/login">
              <Button size="sm">Sign In</Button>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
