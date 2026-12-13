import type { RouteObject } from "react-router";
import { AppShell } from "./AppShell";
import { HistoryRoute } from "./HistoryRoute";
import { NowRoute } from "./NowRoute";
import { SettingsRoute } from "./SettingsRoute";

// The route components are placeholders that later tasks replace with feature pages.
export const routes: RouteObject[] = [
  {
    path: "/",
    element: <AppShell />,
    children: [
      { index: true, element: <NowRoute /> },
      { path: "history", element: <HistoryRoute /> },
      { path: "settings", element: <SettingsRoute /> },
    ],
  },
];
