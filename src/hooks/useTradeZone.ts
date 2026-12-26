import { useCallback, useEffect, useState } from "react";
import { readStoredZone, storeZone, TZ_EVENT } from "@/lib/tradeClock";

/** Selected trading timezone, shared live across the whole binary screen. */
export function useTradeZone() {
  const [zone, setZone] = useState<string>(() => readStoredZone());

  useEffect(() => {
    const onChange = (e: Event) => {
      const next = (e as CustomEvent<string>).detail ?? readStoredZone();
      setZone(next);
    };
    window.addEventListener(TZ_EVENT, onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener(TZ_EVENT, onChange);
      window.removeEventListener("storage", onChange);
    };
  }, []);

  const change = useCallback((next: string) => {
    setZone(next);
    storeZone(next);
  }, []);

  return { zone, setZone: change };
}
