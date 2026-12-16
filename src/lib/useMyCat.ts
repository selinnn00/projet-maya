import { useEffect, useState } from "react";
import { fetchMyCat, type Cat } from "./cat";

export type MyCatState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; cat: Cat | null };

/** The signed-in user's cat, loaded once per screen. `cat` is null if they are not a member yet. */
export function useMyCat(): MyCatState {
  const [state, setState] = useState<MyCatState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    fetchMyCat()
      .then((cat) => {
        if (!cancelled) setState({ status: "ready", cat });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}
