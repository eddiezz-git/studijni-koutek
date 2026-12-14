// What a signed-out device shows (ADR-029). A device set up by the parent shows
// its own children. Otherwise the public list of the family is loaded and the
// tree appears at once; the parent sign-in stays only as a fallback (offline
// first start, no list published yet).
import { useEffect, useState } from "react";
import { loadDevice, saveDevice } from "../../device";
import { PUBLIC_FAMILY, loadPublicProfiles } from "../../data/publicProfiles";
import { ParentLogin } from "./ParentLogin";
import { ProfilePicker } from "./ProfilePicker";

export function DeviceGate() {
  const [state, setState] = useState<"ready" | "loading" | "none">(() => (loadDevice() ? "ready" : PUBLIC_FAMILY ? "loading" : "none"));

  useEffect(() => {
    const device = loadDevice();
    // Automatic devices follow the list (a new child appears); a parent's own choice stays.
    if (!PUBLIC_FAMILY || (device && !device.auto)) return;
    let alive = true;
    void loadPublicProfiles(PUBLIC_FAMILY).then((profiles) => {
      if (!alive) return;
      if (profiles) {
        const now = loadDevice();
        if (!now || (now.auto && JSON.stringify(now.profiles) !== JSON.stringify(profiles))) {
          saveDevice({ familyId: PUBLIC_FAMILY, profiles, auto: true, ...(now?.parentEmail ? { parentEmail: now.parentEmail } : {}) });
        }
        setState("ready");
      } else if (!loadDevice()) setState("none");
    });
    return () => {
      alive = false;
    };
  }, []);

  if (state === "loading") return <div className="center muted">Načítám…</div>;
  return state === "ready" && loadDevice() ? <ProfilePicker key={loadDevice()!.profiles.map((p) => p.studentId).join()} /> : <ParentLogin firstRun />;
}
