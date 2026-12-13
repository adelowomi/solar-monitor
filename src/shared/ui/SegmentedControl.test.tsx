import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SegmentedControl } from "./SegmentedControl";

const options = [
  { value: "signal", label: "Signal" },
  { value: "control", label: "Control room" },
];

describe("SegmentedControl", () => {
  it("exposes a labelled radiogroup and reports the chosen value", () => {
    const onChange = vi.fn();
    render(<SegmentedControl label="View" options={options} value="signal" onChange={onChange} />);
    expect(screen.getByRole("radiogroup", { name: "View" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Signal" })).toBeChecked();
    fireEvent.click(screen.getByRole("radio", { name: "Control room" }));
    expect(onChange).toHaveBeenCalledWith("control");
  });
});
