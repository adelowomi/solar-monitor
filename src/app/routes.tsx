import type { RouteObject } from "react-router";
import { HistoryPage } from "../features/history/HistoryPage";
import type { ApiConfig } from "../shared/env";
import { AppShell } from "./AppShell";
import { NowRoute } from "./NowRoute";
import { RouteError } from "./RouteError";
import { SettingsRoute } from "./SettingsRoute";

export function createRoutes(apiConfig: ApiConfig): RouteObject[] {
  return [
    {
      path: "/",
      element: <AppShell apiConfig={apiConfig} />,
      children: [
        // Per-page boundaries: a page that throws must not unmount the shell's alarm.
        { index: true, element: <NowRoute />, errorElement: <RouteError /> },
        { path: "history", element: <HistoryPage />, errorElement: <RouteError /> },
        { path: "settings", element: <SettingsRoute />, errorElement: <RouteError /> },
      ],
    },
  ];
}
