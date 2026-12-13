// Pictures for interactive image activities (ADR-028, etapa 4). The free plan
// has no Cloud Storage, so a picture is a compressed data URL in one Firestore
// document (families/{f}/images/{id}); a document holds at most ~1 MB.
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../firebase";

export interface ImageDoc { data: string; w: number; h: number; title: string; createdAt?: unknown }

const MAX_SIDE = 1400;
const MAX_BYTES = 850_000;
const cache = new Map<string, Promise<ImageDoc | null>>();

function loadFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Obrázek se nepodařilo načíst."));
    img.src = url;
  });
}

/** Resize and compress in the browser until it fits one document. */
export async function compressImage(file: File): Promise<{ data: string; w: number; h: number }> {
  const img = await loadFile(file);
  let scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
  for (let attempt = 0; attempt < 6; attempt++) {
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    let data = c.toDataURL("image/webp", 0.8);
    if (!data.startsWith("data:image/webp")) data = c.toDataURL("image/jpeg", 0.8);
    if (data.length <= MAX_BYTES) return { data, w, h };
    scale *= 0.75;
  }
  throw new Error("Obrázek je příliš velký i po zmenšení.");
}

export async function uploadImage(familyId: string, id: string, file: File, title: string): Promise<ImageDoc> {
  const c = await compressImage(file);
  const d: ImageDoc = { ...c, title };
  await setDoc(doc(db, `families/${familyId}/images/${id}`), { ...d, createdAt: serverTimestamp() });
  cache.set(`${familyId}/${id}`, Promise.resolve(d));
  return d;
}

export function loadImage(familyId: string, id: string): Promise<ImageDoc | null> {
  const k = `${familyId}/${id}`;
  if (!cache.has(k)) {
    cache.set(k, getDoc(doc(db, `families/${familyId}/images/${id}`)).then((s) => (s.exists() ? (s.data() as ImageDoc) : null), () => null));
  }
  return cache.get(k)!;
}
