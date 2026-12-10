import { useEffect, useState } from "react";

export function useOnline(): boolean {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    addEventListener("online", on);
    addEventListener("offline", off);
    return () => {
      removeEventListener("online", on);
      removeEventListener("offline", off);
    };
  }, []);
  return online;
}

export function OfflineBadge() {
  const online = useOnline();
  if (online) return null;
  return (
    <div className="offline-badge" role="status">
      Bez internetu – výsledky se uloží a odešlou později.
    </div>
  );
}
