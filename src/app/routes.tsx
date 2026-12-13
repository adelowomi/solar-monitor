import type { RouteObject } from "react-router";
import type { ApiConfig } from "../shared/env";
import { AppShell } from "./AppShell";
import { HistoryRoute } from "./HistoryRoute";
import { NowRoute } from "./NowRoute";
import { SettingsRoute } from "./SettingsRoute";

// History and Settings are placeholders that later tasks replace with feature pages.
export function createRoutes(apiConfig: ApiConfig): RouteObject[] {
  return [
    {
      path: "/",
      element: <AppShell apiConfig={apiConfig} />,
      children: [
        { index: true, element: <NowRoute /> },
        { path: "history", element: <HistoryRoute /> },
        { path: "settings", element: <SettingsRoute /> },
      ],
    },
  ];
}
