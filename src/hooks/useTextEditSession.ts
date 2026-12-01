import { useEffect, useRef, useState } from "react";
import { textSuggestionService as service } from "@/services/textSuggestionService";
import type { TextSuggestionState } from "@/types/textSuggestion";

/** A tab owns its lease. Expiry recovers abandoned tabs; failed renewal freezes its draft. */
export function useTextEditSession(id: string, platform: string, refresh: (data: TextSuggestionState) => void) {
  const [token, setToken] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lost, setLost] = useState(false);
  const current = useRef<string | null>(null);
  const receive = useRef(refresh);
  receive.current = refresh;
  const acquire = async () => {
    if (starting) return null;
    setStarting(true); setError(null);
    const session = crypto.randomUUID();
    try {
      const data = await service.session(id, session, "acquire", platform);
      current.current = session; setToken(session); setLost(false); receive.current(data);
      return data;
    } catch (failure) { setError((failure as Error).message); return null; }
    finally { setStarting(false); }
  };
  const release = () => {
    const session = current.current;
    current.current = null; setToken(null); setLost(false); setError(null);
    if (session) void service.session(id, session, "release", platform).then(data => receive.current(data)).catch(() => {});
  };
  const finished = () => { current.current = null; setToken(null); setLost(false); setError(null); };
  useEffect(() => {
    if (!token) return;
    let active = true;
    const timer = window.setInterval(() => {
      void service.session(id, token, "renew", platform).then(data => { if (active) { receive.current(data); setLost(false); setError(null); } })
        .catch(failure => { if (active) { setLost(true); setError("Editing paused: " + (failure as Error).message); } });
    }, 20000);
    return () => { active = false; window.clearInterval(timer); };
  }, [id, platform, token]);
  useEffect(() => () => {
    const session = current.current;
    if (session) void service.session(id, session, "release", platform).catch(() => {});
    current.current = null;
  }, [id, platform]);
  return { token, starting, error, lost, acquire, release, finished };
}
