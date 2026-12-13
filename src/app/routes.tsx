import type { RouteObject } from "react-router";
import { HistoryPage } from "../features/history/HistoryPage";
import type { ApiConfig } from "../shared/env";
import { AppShell } from "./AppShell";
import { NowRoute } from "./NowRoute";
import { SettingsRoute } from "./SettingsRoute";

export function createRoutes(apiConfig: ApiConfig): RouteObject[] {
  return [
    {
      path: "/",
      element: <AppShell apiConfig={apiConfig} />,
      children: [
        { index: true, element: <NowRoute /> },
        { path: "history", element: <HistoryPage /> },
        { path: "settings", element: <SettingsRoute /> },
      ],
    },
  ];
}
