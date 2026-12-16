import { Navigate, createBrowserRouter } from "react-router";
import { RequireSession } from "./components/RequireSession/RequireSession";
import { Home } from "./screens/Home/Home";
import { Login } from "./screens/Login/Login";

export const router = createBrowserRouter([
  { path: "/login", element: <Login /> },
  {
    path: "/",
    element: (
      <RequireSession>
        <Home />
      </RequireSession>
    ),
  },
  { path: "*", element: <Navigate to="/" replace /> },
]);
