import { RouterProvider } from "react-router/dom";
import { useLanguage } from "../../lib/i18n";
import { router } from "../../router";

/** Draws every screen again, in the new language, when it changes in Réglages. */
export function App() {
  const language = useLanguage();
  return <RouterProvider key={language} router={router} />;
}
