import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Lock, Target } from "lucide-react";
import clsx from "clsx";
import { api, ApiError } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import type { MatchScorecard, PredictionBucketLabel } from "../../lib/types";
import { Badge, Button } from "../ui/Primitives";

const BUCKETS: Array<{ value: PredictionBucketLabel; label: string; hint: string }> = [
  { value: "0-5", label: "0–5 Runs", hint: "Tight over or wicket" },
  { value: "6-10", label: "6–10 Runs", hint: "Balanced scoring" },
  { value: "11+", label: "11+ Runs", hint: "Big boundary over" },
];

export function PredictionPanel({ scorecard }: { scorecard: MatchScorecard }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const activeInnings =
    scorecard.innings.find((i) => i.inningsNumber === scorecard.currentInnings) ??
    scorecard.innings[0];

  const defaultOver =
    activeInnings?.openPredictionOver !== null &&
    activeInnings?.openPredictionOver !== undefined &&
    activeInnings.openPredictionOver < scorecard.totalOvers
      ? activeInnings.openPredictionOver
      : null;

  const [selectedBucket, setSelectedBucket] = useState<PredictionBucketLabel>("6-10");
  const [feedback, setFeedback] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  const myPredictionsQuery = useQuery({
    queryKey: ["predictions", scorecard.id, user?.id],
    queryFn: () => api.getMyPredictions(scorecard.id),
    enabled: Boolean(user),
  });

  const submitMutation = useMutation({
    mutationFn: async () => {
      if (defaultOver === null || !activeInnings) {
        throw new Error("No upcoming over is currently open for predictions");
      }
      return api.submitPrediction(scorecard.id, {
        innings: activeInnings.inningsNumber,
        over: defaultOver,
        bucket: selectedBucket,
      });
    },
    onSuccess: () => {
      setFeedback({
        type: "ok",
        text: `Locked in "${selectedBucket}" for Innings ${activeInnings?.inningsNumber}, Over ${(defaultOver ?? 0) + 1}!`,
      });
      void queryClient.invalidateQueries({ queryKey: ["predictions", scorecard.id] });
    },
    onError: (err) => {
      const msg =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
          ? err.message
          : "Could not submit prediction";
      setFeedback({ type: "error", text: msg });
    },
  });

  const existingForOpenOver = myPredictionsQuery.data?.predictions.find(
    (p) => p.innings === activeInnings?.inningsNumber && p.over === defaultOver
  );

  return (
    <div className="space-y-5">
      <div className="kb-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Target className="h-5 w-5 text-emerald-400" />
              <h2 className="text-base font-bold text-white">Predict The Next Over</h2>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Exact bucket: <strong className="text-emerald-400">10 pts</strong> · Adjacent:{" "}
              <strong className="text-amber-300">3 pts</strong> · Miss: 0 pts. Locks the moment the
              over begins.
            </p>
          </div>
          {defaultOver !== null && activeInnings ? (
            <Badge tone="emerald">
              Inn {activeInnings.inningsNumber} · Over {defaultOver + 1} Open
            </Badge>
          ) : (
            <Badge tone="slate">
              <Lock className="h-3 w-3" /> Innings Closed
            </Badge>
          )}
        </div>

        {!user ? (
          <div className="mt-5 rounded-xl border border-slate-800 bg-navy-950/70 p-5 text-center">
            <p className="text-sm text-slate-300">Sign in to lock predictions and climb the leaderboard.</p>
            <div className="mt-3 flex justify-center gap-2">
              <Link to="/login">
                <Button size="sm">Sign In</Button>
              </Link>
              <Link to="/signup">
                <Button variant="secondary" size="sm">
                  Create Account
                </Button>
              </Link>
            </div>
          </div>
        ) : existingForOpenOver ? (
          <div className="mt-5 flex items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
            <div className="text-sm">
              <span className="font-semibold text-white">
                Prediction locked: <span className="font-mono text-emerald-300">{existingForOpenOver.bucket}</span>
              </span>
              <p className="text-xs text-slate-300">
                Innings {existingForOpenOver.innings}, Over {existingForOpenOver.over + 1} will be
                automatically scored once the 6 legal balls finish.
              </p>
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Run bucket">
              {BUCKETS.map((b) => {
                const active = selectedBucket === b.value;
                return (
                  <button
                    key={b.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => {
                      setSelectedBucket(b.value);
                      setFeedback(null);
                    }}
                    className={clsx(
                      "kb-focus rounded-xl border p-4 text-left transition-all",
                      active
                        ? "border-emerald-400 bg-emerald-500/15 shadow-emeraldGlow"
                        : "border-slate-800 bg-navy-950/70 hover:border-slate-600"
                    )}
                  >
                    <div className="font-mono text-lg font-extrabold text-white">{b.label}</div>
                    <div className="mt-0.5 text-xs text-slate-400">{b.hint}</div>
                  </button>
                );
              })}
            </div>

            {feedback && (
              <div
                role="status"
                className={clsx(
                  "rounded-xl px-4 py-2.5 text-xs font-medium",
                  feedback.type === "ok"
                    ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                    : "border border-rose-500/30 bg-rose-500/10 text-rose-200"
                )}
              >
                {feedback.text}
              </div>
            )}

            <Button
              onClick={() => submitMutation.mutate()}
              loading={submitMutation.isPending}
              disabled={defaultOver === null}
              className="w-full sm:w-auto"
            >
              Lock Prediction ({selectedBucket})
            </Button>
          </div>
        )}
      </div>

      {/* My Prediction History */}
      {user && (
        <div className="kb-card overflow-hidden">
          <div className="border-b border-slate-800 bg-navy-950/50 px-5 py-3.5">
            <h3 className="text-sm font-bold text-white">Your Predictions</h3>
          </div>
          {!myPredictionsQuery.data?.predictions.length ? (
            <p className="px-5 py-8 text-center text-sm text-slate-500">
              No predictions submitted for this match yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-800/70">
              {myPredictionsQuery.data.predictions.map((pred) => (
                <div
                  key={pred.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 text-xs"
                >
                  <div>
                    <span className="font-semibold text-white">
                      Inn {pred.innings} · Over {pred.over + 1}
                    </span>
                    <span className="ml-2 font-mono text-emerald-300">Pick: {pred.bucket}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {pred.result ? (
                      <>
                        <span className="text-slate-400 font-mono">
                          Actual: {pred.result.actualRuns} ({pred.result.actualBucket})
                        </span>
                        <Badge
                          tone={
                            pred.result.points === 10
                              ? "emerald"
                              : pred.result.points === 3
                              ? "amber"
                              : "slate"
                          }
                        >
                          +{pred.result.points} pts · {pred.result.outcome}
                        </Badge>
                      </>
                    ) : (
                      <Badge tone="sky">Pending</Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
