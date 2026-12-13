import { render, screen, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it } from "vitest";
import { App } from "./App";
import { routes } from "./routes";

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
}

describe("AppShell", () => {
  it("renders the Now page at / with History in the main nav", () => {
    renderAt("/");
    expect(screen.getByRole("heading", { name: "Now" })).toBeInTheDocument();
    const mainNav = screen.getByRole("navigation", { name: "Main" });
    expect(within(mainNav).getByRole("link", { name: "History" })).toBeInTheDocument();
  });

  it("renders History at /history and Settings at /settings", () => {
    renderAt("/history");
    expect(screen.getByRole("heading", { name: "History" })).toBeInTheDocument();
  });

  it("offers Now, History and Settings in the phone tab bar", () => {
    renderAt("/settings");
    expect(screen.getByRole("heading", { name: "Settings" })).toBeInTheDocument();
    const tabs = screen.getByRole("navigation", { name: "Tabs" });
    expect(within(tabs).getAllByRole("link").map((link) => link.textContent)).toEqual([
      "Now",
      "History",
      "Settings",
    ]);
  });

  it("shows the config-missing screen when env is absent", () => {
    render(<App apiConfig={null} />);
    expect(screen.getByText(/VITE_SUNHOUSE_API_BASE/)).toBeInTheDocument();
  });
});
