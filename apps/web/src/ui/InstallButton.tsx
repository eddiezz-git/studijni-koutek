import { useState } from "react";
import { isInstalled, useInstallPrompt } from "./install";
import { Modal } from "./Modal";

/** "Do mobilu" button: one-tap install where the browser allows it, otherwise instructions. */
export function InstallButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="btn small" onClick={() => setOpen(true)}>📲 Do mobilu</button>
      {open && <InstallDialog onClose={() => setOpen(false)} />}
    </>
  );
}

export function InstallDialog({ onClose }: { onClose: () => void }) {
  const { available, install } = useInstallPrompt();
  const [done, setDone] = useState(false);
  const installed = isInstalled();
  return (
    <Modal title="Přidat aplikaci na plochu" onClose={onClose} footer={<button className="btn primary" onClick={onClose}>Rozumím!</button>}>
      <section className="info-box">
        {installed ? (
          <p className="info-title">✅ Aplikace už běží jako nainstalovaná</p>
        ) : available ? (
          <>
            <p className="info-title">⚡ Rychlá instalace</p>
            <p>Tento prohlížeč umí Studijní koutek nainstalovat jedním klepnutím.</p>
            <button
              className="btn primary"
              onClick={async () => {
                setDone(await install());
              }}
            >
              Nainstalovat aplikaci
            </button>
          </>
        ) : (
          <>
            <p className="info-title">ℹ️ Instalace podle zařízení</p>
            <p>{done ? "Hotovo, ikonu najdeš na ploše." : "Tady prohlížeč rychlou instalaci nenabízí. Postupuj podle návodu pro své zařízení."}</p>
          </>
        )}
      </section>
      <section className="info-box">
        <p className="info-title">🤖 Android (Chrome)</p>
        <ol>
          <li>Otevři tuto stránku v Chromu na telefonu nebo tabletu.</li>
          <li>Vpravo nahoře klepni na menu ⋮ a vyber „Přidat na plochu“ nebo „Instalovat aplikaci“.</li>
          <li>Aplikace se pak spouští z ikony na ploše přes celou obrazovku.</li>
        </ol>
      </section>
      <section className="info-box">
        <p className="info-title">🍎 iPhone / iPad (Safari)</p>
        <ol>
          <li>Otevři tuto stránku v Safari.</li>
          <li>Klepni na Sdílet (čtvereček se šipkou nahoru).</li>
          <li>Vyber „Přidat na plochu“ a potvrď „Přidat“.</li>
        </ol>
      </section>
      <section className="info-box">
        <p className="info-title">💻 Počítač (Chrome, Edge)</p>
        <ol>
          <li>V adresním řádku vpravo klikni na ikonu instalace (monitor se šipkou).</li>
          <li>Potvrď „Instalovat“. Aplikace se objeví v nabídce Start.</li>
        </ol>
      </section>
    </Modal>
  );
}
