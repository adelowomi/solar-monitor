import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { AlarmStatus, AlarmSummary } from "../../../shared/alertEvent";
import { AlarmPanel } from "./AlarmPanel";

function summaryWith(status: AlarmStatus): AlarmSummary {
  return { status, isStreamConnected: true, soundingEvents: ["grid_lost"], pushDeviceCount: null };
}

describe("AlarmPanel", () => {
  it.each([
    ["needs_gesture", "CLICK ANYWHERE"],
    ["never_armed", "NOT ARMED"],
  ] as const)("%s never shows the bare armed label or claims to be sounding", (status, label) => {
    render(<AlarmPanel summary={summaryWith(status)} />);
    expect(screen.getByText(label)).toBeInTheDocument();
    expect(screen.queryByText("ARMED")).not.toBeInTheDocument();
    expect(screen.queryByText(/Sounds on/)).not.toBeInTheDocument();
    expect(screen.getByText(/Will sound on: grid lost once armed/)).toBeInTheDocument();
  });

  it("armed says what sounds", () => {
    render(<AlarmPanel summary={summaryWith("armed")} />);
    expect(screen.getByText("ARMED")).toBeInTheDocument();
    expect(screen.getByText(/Sounds on: grid lost\./)).toBeInTheDocument();
  });

  it("reconnecting is still armed and still says what sounds", () => {
    render(<AlarmPanel summary={summaryWith("armed_reconnecting")} />);
    expect(screen.getByText("RECONNECTING")).toBeInTheDocument();
    expect(screen.getByText(/Sounds on: grid lost\./)).toBeInTheDocument();
    expect(screen.queryByText(/once armed/)).not.toBeInTheDocument();
  });
});
