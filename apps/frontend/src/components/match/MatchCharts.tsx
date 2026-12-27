import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { InningsScorecard } from "../../lib/types";

export function MatchCharts({ innings }: { innings: InningsScorecard }) {
  if (innings.overBreakdown.length === 0) {
    return (
      <div className="kb-card p-8 text-center text-sm text-slate-400">
        Charts will populate once the first over gets underway.
      </div>
    );
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {/* Runs per Over Manhattan */}
      <div className="kb-card overflow-hidden p-5">
        <div className="mb-4">
          <h3 className="text-sm font-bold text-white">Runs Per Over</h3>
          <p className="text-xs text-slate-400">
            {innings.battingTeam.name} scoring tempo
          </p>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={innings.overBreakdown}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e2d4a" />
              <XAxis
                dataKey="over"
                stroke="#64748b"
                tick={{ fill: "#94a3b8", fontSize: 11 }}
                tickFormatter={(v) => `Ov ${v}`}
              />
              <YAxis
                allowDecimals={false}
                stroke="#64748b"
                tick={{ fill: "#94a3b8", fontSize: 11 }}
              />
              <Tooltip
                cursor={{ fill: "rgba(255,255,255,0.06)" }}
                contentStyle={{
                  backgroundColor: "#0b1220",
                  border: "1px solid #334155",
                  borderRadius: "12px",
                  fontSize: "12px",
                  color: "#f8fafc",
                }}
              />
              <Bar dataKey="runs" fill="#10b981" radius={[6, 6, 0, 0]} name="Runs" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Cumulative Worm */}
      <div className="kb-card overflow-hidden p-5">
        <div className="mb-4">
          <h3 className="text-sm font-bold text-white">Cumulative Score Worm</h3>
          <p className="text-xs text-slate-400">
            Innings progression across overs
          </p>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={innings.wormProgression}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e2d4a" />
              <XAxis
                dataKey="over"
                stroke="#64748b"
                tick={{ fill: "#94a3b8", fontSize: 11 }}
                tickFormatter={(v) => `Ov ${v}`}
              />
              <YAxis
                allowDecimals={false}
                stroke="#64748b"
                tick={{ fill: "#94a3b8", fontSize: 11 }}
              />
              <Tooltip
                cursor={{ stroke: "#38bdf8", strokeDasharray: "3 3", strokeOpacity: 0.5 }}
                contentStyle={{
                  backgroundColor: "#0b1220",
                  border: "1px solid #334155",
                  borderRadius: "12px",
                  fontSize: "12px",
                  color: "#f8fafc",
                }}
              />
              <Line
                type="monotone"
                dataKey="cumulativeRuns"
                stroke="#38bdf8"
                strokeWidth={2.5}
                dot={{ r: 4, fill: "#38bdf8" }}
                name="Total Runs"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
