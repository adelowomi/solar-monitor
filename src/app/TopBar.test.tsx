import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TopBar } from "./TopBar";

function renderTopBar(queryClient: QueryClient) {
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <TopBar alarmPill={null} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("TopBar refresh", () => {
  afterEach(cleanup);

  it("refresh refetches", () => {
    const queryClient = new QueryClient();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    renderTopBar(queryClient);
    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
    expect(invalidate).toHaveBeenCalledTimes(1);
  });

  it("disables refresh and marks it busy while a query is fetching", async () => {
    const queryClient = new QueryClient();
    let finish: () => void = () => undefined;
    void queryClient.query({
      queryKey: ["slow"],
      queryFn: () =>
        new Promise<string>((resolve) => {
          finish = () => { resolve("done"); };
        }),
    });
    renderTopBar(queryClient);
    const button = screen.getByRole("button", { name: "Refresh" });
    await waitFor(() => { expect(button).toBeDisabled(); });
    expect(button).toHaveAttribute("aria-busy", "true");
    finish();
    await waitFor(() => { expect(button).toBeEnabled(); });
  });
});
