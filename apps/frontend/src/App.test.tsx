import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BallIndicator } from "./components/match/BallIndicator";
import { ConnectionBadge } from "./components/layout/ConnectionBadge";

describe("Frontend UI Components", () => {
  it("renders BallIndicator outcomes accurately", () => {
    render(
      <div>
        <BallIndicator code="6" isSix />
        <BallIndicator code="W" isWicket />
        <BallIndicator code="4" isFour />
        <BallIndicator code="wd" />
      </div>
    );
    expect(screen.getByLabelText("Ball outcome 6")).toBeInTheDocument();
    expect(screen.getByLabelText("Ball outcome W")).toBeInTheDocument();
    expect(screen.getByLabelText("Ball outcome 4")).toBeInTheDocument();
    expect(screen.getByLabelText("Ball outcome wd")).toBeInTheDocument();
  });

  it("renders live, reconnecting, and offline connection states clearly", () => {
    const { rerender } = render(<ConnectionBadge state="live" />);
    expect(screen.getByText(/LIVE FEED/i)).toBeInTheDocument();

    rerender(<ConnectionBadge state="reconnecting" />);
    expect(screen.getByText(/RECONNECTING/i)).toBeInTheDocument();

    rerender(
      <ConnectionBadge state="offline" offlineSnapshotAt="2026-12-27T06:00:00.000Z" />
    );
    expect(screen.getByText(/OFFLINE/i)).toBeInTheDocument();
  });
});
