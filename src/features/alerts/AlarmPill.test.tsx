import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AlarmPill } from "./AlarmPill";

const noop = () => undefined;

describe("AlarmPill", () => {
  it("shows the armed copy", () => {
    render(<AlarmPill status="armed" isPushUnavailable={false} onArm={noop} onTest={noop} />);
    expect(screen.getByText("Alarm armed on this computer")).toBeInTheDocument();
  });

  it("shows the reconnecting copy", () => {
    render(<AlarmPill status="armed_reconnecting" isPushUnavailable={false} onArm={noop} onTest={noop} />);
    expect(screen.getByText("Alarm armed · reconnecting")).toBeInTheDocument();
  });

  it("offers a test from an armed pill", () => {
    const onTest = vi.fn();
    render(<AlarmPill status="armed" isPushUnavailable={false} onArm={noop} onTest={onTest} />);
    fireEvent.click(screen.getByRole("button", { name: "Test" }));
    expect(onTest).toHaveBeenCalledTimes(1);
  });

  it("turns needs_gesture into a re-arm button", () => {
    const onArm = vi.fn();
    render(<AlarmPill status="needs_gesture" isPushUnavailable={false} onArm={onArm} onTest={noop} />);
    const button = screen.getByRole("button", { name: /click anywhere to re-arm/ });
    expect(button).toHaveTextContent("Alarm off — click anywhere to re-arm");
    fireEvent.click(button);
    expect(onArm).toHaveBeenCalledTimes(1);
  });

  it("offers to enable the alarm when it was never armed", () => {
    const onArm = vi.fn();
    render(<AlarmPill status="never_armed" isPushUnavailable={false} onArm={onArm} onTest={noop} />);
    fireEvent.click(screen.getByRole("button", { name: "Enable alarm" }));
    expect(onArm).toHaveBeenCalledTimes(1);
  });

  it("warns when push is unavailable", () => {
    render(<AlarmPill status="armed" isPushUnavailable onArm={noop} onTest={noop} />);
    expect(
      screen.getByText("Push unavailable — you'll only be alerted while this tab is open")
    ).toBeInTheDocument();
  });

  it("omits the push warning otherwise", () => {
    render(<AlarmPill status="armed" isPushUnavailable={false} onArm={noop} onTest={noop} />);
    expect(screen.queryByText(/Push unavailable/)).not.toBeInTheDocument();
  });
});
