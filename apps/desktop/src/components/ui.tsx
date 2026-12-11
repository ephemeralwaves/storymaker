import { useEffect, useState, type ReactNode } from "react";
import { shrinkImage } from "../lib/util";

export function Lumen({ size = 72, lit = true }: { size?: number; lit?: boolean }) {
  return (
    <svg className={lit ? "lumen" : "lumen out"} width={size} height={size} viewBox="0 0 80 80" aria-hidden="true">
      <ellipse cx="40" cy="70" rx="16" ry="4" fill="currentColor" opacity="0.15" />
      <path d="M22 34c0-12 8-20 18-20s18 8 18 20v16c0 8-8 14-18 14s-18-6-18-14V34z" fill="#f4d7a4" />
      <path d="M24 28c2-10 8-16 10-16 1 6-2 12-8 16" fill="#e7b56a" />
      <path d="M56 28c-2-10-8-16-10-16-1 6 2 12 8 16" fill="#e7b56a" />
      <circle cx="33" cy="40" r="2.2" fill="#3c291f" />
      <circle cx="47" cy="40" r="2.2" fill="#3c291f" />
      <path d="M36 48c2 2 6 2 8 0" fill="none" stroke="#3c291f" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="34" y="14" width="12" height="10" rx="3" fill="#f2c14e" />
      <path d="M40 8v6" stroke="#e2a15a" strokeWidth="2" strokeLinecap="round" />
      <circle cx="40" cy="19" r="3" fill="#fff4d2" />
    </svg>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="field">
      <span>{label}</span>
      {hint ? <p className="hint">{hint}</p> : null}
      {children}
    </div>
  );
}

export function Lightbox({ src, alt, onClose }: { src: string; alt: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="lightbox" role="dialog" aria-modal="true" aria-label={alt} onClick={onClose}>
      <button type="button" className="btn lightbox-close" onClick={onClose}>
        Close
      </button>
      <img src={src} alt={alt} onClick={(event) => event.stopPropagation()} />
    </div>
  );
}

export function PictureField({ image, onChange, alt = "Picture" }: { image: string; onChange: (image: string) => void; alt?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Field label="Picture" hint={image ? "Click the picture to see it large." : undefined}>
      <div className="portrait-row">
        {image ? (
          <button type="button" className="portrait-btn" aria-label={`See ${alt} larger`} onClick={() => setOpen(true)}>
            <img className="portrait" src={image} alt="" />
          </button>
        ) : (
          <p className="muted">No picture yet. It appears on the vision board when this page is pinned.</p>
        )}
        <div className="row">
          <label className="btn">
            {image ? "Replace picture" : "Add a picture"}
            <input
              hidden
              type="file"
              accept="image/*"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (!file) return;
                void shrinkImage(file).then(onChange);
              }}
            />
          </label>
          {image ? (
            <button type="button" className="text-btn" onClick={() => onChange("")}>
              Remove picture
            </button>
          ) : null}
        </div>
      </div>
      {open && image ? <Lightbox src={image} alt={alt} onClose={() => setOpen(false)} /> : null}
    </Field>
  );
}

export function glanceHit(glance: string, characterIds: string[], loreIds: string[]): boolean {
  if (!glance) return true;
  const split = glance.indexOf(":");
  if (split < 0) return true;
  const kind = glance.slice(0, split);
  const id = glance.slice(split + 1);
  return kind === "lore" ? loreIds.includes(id) : characterIds.includes(id);
}

export function linkSummary(names: string[]): string {
  const clean = names.map((name) => name.trim()).filter(Boolean);
  if (!clean.length) return "Nothing linked";
  if (clean.length <= 2) return clean.join(", ");
  return `${clean.slice(0, 2).join(", ")} +${clean.length - 2}`;
}

export function GlanceFilter({
  noun,
  characters,
  lore,
  value,
  onChange,
}: {
  noun: string;
  characters: { id: string; name: string }[];
  lore: { id: string; title: string }[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="field glance-filter">
      <span>Who appears</span>
      <select aria-label={`Mark ${noun} that include a person or lore note`} value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">All of them</option>
        {characters.length ? (
          <optgroup label="People">
            {characters.map((character) => (
              <option key={character.id} value={`person:${character.id}`}>
                {character.name || "Unnamed"}
              </option>
            ))}
          </optgroup>
        ) : null}
        {lore.length ? (
          <optgroup label="Lore">
            {lore.map((entry) => (
              <option key={entry.id} value={`lore:${entry.id}`}>
                {entry.title || "Untitled"}
              </option>
            ))}
          </optgroup>
        ) : null}
      </select>
      <p className="hint">Pick a person or a lore note to mark the {noun} that include them.</p>
    </label>
  );
}

export function Empty({ title, text }: { title: string; text: string }) {
  return (
    <div className="empty">
      <Lumen />
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}
