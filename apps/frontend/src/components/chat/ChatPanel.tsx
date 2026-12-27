import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { MessageSquare, Send, ShieldCheck } from "lucide-react";
import { api, ApiError } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import type { ChatMessageItem, WsConnectionState } from "../../lib/types";
import { ConnectionBadge } from "../layout/ConnectionBadge";
import { Button, Input } from "../ui/Primitives";

export function ChatPanel({
  matchId,
  liveMessages,
  wsState = "live",
}: {
  matchId: string;
  liveMessages: ChatMessageItem[];
  wsState?: WsConnectionState;
}) {
  const { user } = useAuth();
  const { showToast } = useToast();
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
          setErrorMsg(`Blocked by moderation: ${err.message}`);
          showToast({ tone: "error", title: "Message blocked", description: err.message });
          return;
        }
        if (err.status === 429) {
          setErrorMsg("Rate limit reached: maximum 5 messages every 10 seconds.");
          return;
        }
        setErrorMsg(err.message);
      } else {
        setErrorMsg("Unable to send message right now.");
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
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] bg-navy-950/60 px-5 py-3.5">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-white">Fan Community Chat</h2>
            <span className="inline-flex items-center gap-1 rounded-full border border-accent/25 bg-accent-muted px-2 py-0.5 text-[10px] font-semibold text-accent">
              <ShieldCheck className="h-3 w-3" /> Moderated
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            5 messages / 10s limit · Real-time match discussion
          </p>
        </div>
        <ConnectionBadge state={wsState} />
      </div>

      {/* Stream */}
      <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4" aria-live="polite">
        {combinedMessages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-navy-800 text-slate-400">
              <MessageSquare className="h-5 w-5" />
            </div>
            <p className="text-sm font-semibold text-white">Start the match conversation</p>
            <p className="mt-1 max-w-xs text-xs text-slate-400">
              No messages yet. Share your reaction to the latest delivery.
            </p>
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
                  <span className="font-semibold text-slate-200">{msg.username}</span>
                  {msg.role === "admin" && (
                    <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-300">
                      Admin
                    </span>
                  )}
                  <span className="text-slate-500">
                    {new Date(msg.createdAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <div
                  className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                    isOwn
                      ? "rounded-tr-sm border border-accent/25 bg-accent-muted text-emerald-50"
                      : "rounded-tl-sm border border-white/[0.08] bg-navy-800 text-slate-100"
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

      {/* Input */}
      <div className="border-t border-white/[0.07] bg-navy-950/75 p-4">
        {errorMsg && (
          <div
            role="alert"
            className="mb-2.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-200"
          >
            {errorMsg}
          </div>
        )}

        {user ? (
          <form onSubmit={handleSubmit} className="flex gap-2">
            <Input
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="React to the match…"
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
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
            <span>Sign in to join the live match conversation.</span>
            <Link to="/login">
              <Button size="sm">Sign In</Button>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
