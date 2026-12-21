import type { ReactNode } from "react";
import { Navigate, createBrowserRouter } from "react-router";
import { AppLayout } from "./components/AppLayout/AppLayout";
import { RequireSession } from "./components/RequireSession/RequireSession";
import { Agenda } from "./screens/Agenda/Agenda";
import { CareHistory } from "./screens/CareHistory/CareHistory";
import { ComingSoon } from "./screens/ComingSoon/ComingSoon";
import { Emergency } from "./screens/Emergency/Emergency";
import { Feeding } from "./screens/Feeding/Feeding";
import { Health } from "./screens/Health/Health";
import { Home } from "./screens/Home/Home";
import { Login } from "./screens/Login/Login";
import { More } from "./screens/More/More";
import { Settings } from "./screens/Settings/Settings";
import { Stock } from "./screens/Stock/Stock";
import { Welcome } from "./screens/Welcome/Welcome";

function signedIn(element: ReactNode) {
  return <RequireSession>{element}</RequireSession>;
}

export const router = createBrowserRouter([
  { path: "/login", element: <Login /> },
  {
    path: "/welcome",
    element: (
      <RequireSession allowMissingFirstName>
        <Welcome />
      </RequireSession>
    ),
  },
  // Tab screens, with the bottom tab bar.
  {
    path: "/",
    element: signedIn(<AppLayout />),
    children: [
      { index: true, element: <Home /> },
      { path: "agenda", element: <Agenda /> },
      { path: "stock", element: <Stock /> },
      { path: "health", element: <Health /> },
      { path: "more", element: <More /> },
    ],
  },
  // Screens without the tab bar, with a back link.
  { path: "/emergency", element: signedIn(<Emergency />) },
  { path: "/agenda/history", element: signedIn(<CareHistory list="cares" />) },
  { path: "/agenda/notes", element: signedIn(<CareHistory list="notes" />) },
  { path: "/feeding", element: signedIn(<Feeding />) },
  { path: "/settings", element: signedIn(<Settings />) },
  { path: "/members", element: signedIn(<ComingSoon title="Membres" backTo="/more" />) },
  { path: "*", element: <Navigate to="/" replace /> },
]);
