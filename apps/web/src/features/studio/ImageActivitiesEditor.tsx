// Parent's editor of interactive pictures (ADR-028, etapa 4): upload a picture,
// mark places by two taps (corner, opposite corner) or by numbers, name them.
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { ImageActivity, ImageRegion } from "@sk/schema";
import { doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "../../firebase";
import type { Topic } from "../../data/repo";
import { loadImage, uploadImage, type ImageDoc } from "../../data/images";

const slug = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "obrazek";
const round = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000;

export function ImageActivitiesEditor({ topic, familyId }: { topic: Topic; familyId: string }) {
  const [list, setList] = useState<ImageActivity[]>(topic.imageActivities ?? []);
  const [sel, setSel] = useState(0);
  const [img, setImg] = useState<ImageDoc | null>(null);
  const [corner, setCorner] = useState<{ x: number; y: number } | null>(null);
  const [title, setTitle] = useState("");
  const [map, setMap] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const a = list[sel];

  useEffect(() => {
    setImg(null);
    if (a) void loadImage(familyId, a.imageId).then(setImg);
  }, [familyId, a?.imageId]); // eslint-disable-line react-hooks/exhaustive-deps

  const patch = (next: ImageActivity) => setList(list.map((x, i) => (i === sel ? next : x)));
  const add = async () => {
    const f = fileRef.current?.files?.[0];
    if (!f || !title.trim()) return setMsg("Vyber obrázek a napiš název.");
    setBusy(true);
    setMsg("");
    try {
      const id = `${slug(topic.id).slice(0, 20)}-${slug(title)}-${Date.now().toString(36)}`.slice(0, 64);
      await uploadImage(familyId, id, f, title.trim());
      setList([...list, { id: slug(title).slice(0, 60) + "-" + (list.length + 1), title: title.trim(), imageId: id, regions: [], ...(map ? { map: true } : {}) }]);
      setSel(list.length);
      setTitle("");
      if (fileRef.current) fileRef.current.value = "";
      setMsg("Obrázek nahrán. Teď označ místa: ťukni na jeden roh a pak na protější roh.");
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const click = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!a) return;
    const r = e.currentTarget.getBoundingClientRect();
    const p = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
    if (!corner) return setCorner(p);
    const x = Math.min(corner.x, p.x), y = Math.min(corner.y, p.y);
    const region: ImageRegion = { id: `m${a.regions.length + 1}-${Date.now().toString(36).slice(-3)}`, label: "", x: round(x), y: round(y), w: round(Math.max(0.02, Math.abs(p.x - corner.x))), h: round(Math.max(0.02, Math.abs(p.y - corner.y))) };
    patch({ ...a, regions: [...a.regions, region] });
    setCorner(null);
  };
  const setRegion = (k: number, r: Partial<ImageRegion>) => a && patch({ ...a, regions: a.regions.map((x, i) => (i === k ? { ...x, ...r } : x)) });
  const save = async () => {
    const bad = list.find((x) => x.regions.length < 2 || x.regions.some((r) => !r.label.trim()));
    if (bad) return setMsg(`„${bad.title}“: potřebuje aspoň dvě místa a každé s názvem.`);
    const dupl = list.find((x) => new Set(x.regions.map((r) => r.label.trim().toLowerCase())).size !== x.regions.length);
    if (dupl) return setMsg(`„${dupl.title}“: dvě místa mají stejný název, hra by nebyla jednoznačná.`);
    setBusy(true);
    try {
      const clean = list.map((x) => ({ ...x, regions: x.regions.map((r) => ({ ...r, label: r.label.trim(), ...(r.accepted?.length ? { accepted: r.accepted } : {}) })) }));
      await updateDoc(doc(db, `families/${familyId}/topics/${topic.id}`), { imageActivities: JSON.parse(JSON.stringify(clean)), updatedAt: serverTimestamp() });
      setMsg("Uloženo ✓");
    } catch (e) {
      setMsg(`Uložení se nepovedlo: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card stack image-editor">
      <h2>🖼️ Interaktivní obrázky</h2>
      <p className="muted small">Obrázek s označenými místy: mladší dítě hledá místo podle názvu, starší místa pojmenovává (slepá mapa, zakryté popisky). Souřadnice se ukládají poměrně k obrázku.</p>
      {list.length > 0 && (
        <div className="seg-tabs" role="tablist">
          {list.map((x, i) => <button key={x.id} role="tab" aria-selected={i === sel} className={i === sel ? "on" : ""} onClick={() => { setSel(i); setCorner(null); }}>{x.title}</button>)}
        </div>
      )}
      {a && (
        <>
          <label className="check"><input type="checkbox" checked={!!a.map} onChange={(e) => patch({ ...a, map: e.target.checked || undefined })} /> Slepá mapa (popisky zakryté)</label>
          {img ? (
            <div className="image-stage editor" style={{ aspectRatio: `${img.w} / ${img.h}` }} onClick={click}>
              <img src={img.data} alt={a.title} />
              {a.regions.map((r, k) => (
                <span key={r.id} className="image-region edit" style={{ left: `${r.x * 100}%`, top: `${r.y * 100}%`, width: `${r.w * 100}%`, height: `${r.h * 100}%` }}>
                  <span className="region-tag">{k + 1}. {r.label || "?"}</span>
                </span>
              ))}
              {corner && <span className="corner-mark" style={{ left: `${corner.x * 100}%`, top: `${corner.y * 100}%` }} />}
            </div>
          ) : (
            <p className="muted">Načítám obrázek…</p>
          )}
          <p className="muted small">{corner ? "Teď ťukni na protější roh místa." : "Ťukni na roh místa, které chceš označit."}</p>
          <table className="data">
            <thead><tr><th>#</th><th>Název místa</th><th>Další přijaté odpovědi</th><th>Poloha (%)</th><th></th></tr></thead>
            <tbody>
              {a.regions.map((r, k) => (
                <tr key={r.id}>
                  <td>{k + 1}</td>
                  <td><input aria-label={`Název místa ${k + 1}`} value={r.label} onChange={(e) => setRegion(k, { label: e.target.value })} /></td>
                  <td><input aria-label={`Další odpovědi ${k + 1}`} value={(r.accepted ?? []).join(", ")} placeholder="oddělené čárkou" onChange={(e) => setRegion(k, { accepted: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) })} /></td>
                  <td className="region-pos">
                    {(["x", "y", "w", "h"] as const).map((key) => (
                      <input key={key} type="number" min={0} max={100} step={1} aria-label={`${key} místa ${k + 1}`} value={Math.round(r[key] * 100)} onChange={(e) => { const v = round(Number(e.target.value) / 100); setRegion(k, { [key]: key === "w" || key === "h" ? Math.max(0.01, v) : v }); }} />
                    ))}
                  </td>
                  <td><button className="btn small danger" onClick={() => patch({ ...a, regions: a.regions.filter((_, i) => i !== k) })}>Smazat</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="row-wrap">
            <button className="btn small" onClick={() => patch({ ...a, regions: [...a.regions, { id: `m${a.regions.length + 1}-${Date.now().toString(36).slice(-3)}`, label: "", x: 0.4, y: 0.4, w: 0.2, h: 0.2 }] })}>+ Místo bez klikání</button>
            <button className="btn small danger" onClick={() => { setList(list.filter((_, i) => i !== sel)); setSel(0); }}>Odebrat obrázek z tématu</button>
          </div>
        </>
      )}
      <div className="row-wrap">
        <label className="field"><span>Název nového obrázku</span><input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="např. Lesní patra" /></label>
        <label className="field"><span>Soubor</span><input ref={fileRef} type="file" accept="image/*" /></label>
        <label className="check"><input type="checkbox" checked={map} onChange={(e) => setMap(e.target.checked)} /> Slepá mapa</label>
        <button className="btn" disabled={busy} onClick={() => void add()}>Nahrát obrázek</button>
      </div>
      <div className="row-wrap">
        <button className="btn primary" disabled={busy} onClick={() => void save()}>Uložit obrázky tématu</button>
        {topic.studentIds[0] && <Link className="btn ghost" to={`/aktivity/nahled/${topic.studentIds[0]}/${topic.id}/obrazky`}>👁️ Dětský náhled</Link>}
      </div>
      {msg && <p className={msg.startsWith("Uloženo") || msg.startsWith("Obrázek nahrán") ? "ok" : "error"} role="status">{msg}</p>}
    </section>
  );
}
