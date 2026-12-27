import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { ScorecardTable } from "./components/match/ScorecardTable";
import { ScrollToTopButton } from "./components/ui/ScrollToTopButton";
import type { InningsScorecard } from "./lib/types";

const scheduledInnings: InningsScorecard = {
  inningsNumber: 1,
  status: "NOT_STARTED",
  battingTeam: {
    id: "t-del",
    name: "Delhi Titans",
    shortName: "DEL",
    primaryColor: "#6366f1",
    logoText: "DT",
  },
  bowlingTeam: {
    id: "t-che",
    name: "Chennai Chargers",
    shortName: "CHE",
    primaryColor: "#f59e0b",
    logoText: "CC",
  },
  totalRuns: 0,
  wickets: 0,
  legalBalls: 0,
  overs: "0.0",
  runRate: 0,
  requiredRunRate: null,
  targetRuns: null,
  extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, total: 0 },
  partnershipRuns: 0,
  partnershipBalls: 0,
  batting: [],
  bowling: [],
  fallOfWickets: [],
  overBreakdown: [],
  wormProgression: [],
  striker: null,
  nonStriker: null,
  currentBowler: null,
  openPredictionOver: 0,
};

describe("Phase 2 UI polish components", () => {
  it("renders a clean scheduled-match state on Scorecard without misleading 0/0 stats", () => {
    render(
      <ScorecardTable
        innings={scheduledInnings}
        matchStatus="SCHEDULED"
        tossSummary="Chennai Chargers chose to bowl"
      />
    );

    expect(screen.getByText(/Match Scheduled · Not Started/i)).toBeInTheDocument();
    expect(screen.getByText(/Delhi Titans vs Chennai Chargers/i)).toBeInTheDocument();
    expect(screen.getByText(/Chennai Chargers chose to bowl/i)).toBeInTheDocument();
    expect(screen.queryByText(/0\/0/)).not.toBeInTheDocument();
    expect(screen.queryByText("Strike")).not.toBeInTheDocument();
    expect(screen.queryByText("Bowling")).not.toBeInTheDocument();
  });

  it("positions ScrollToTopButton on the right side with safe-area bottom spacing", () => {
    Object.defineProperty(window, "scrollY", { value: 600, writable: true, configurable: true });
    render(<ScrollToTopButton />);
    fireEvent.scroll(window);

    const button = screen.getByRole("button", { name: /scroll to top/i });
    expect(button).toBeInTheDocument();
    expect(button.className).toContain("right-4");
    expect(button.className).toContain("safe-area-inset-bottom");
  });
});
