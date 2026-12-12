import { useRef, useState, type PointerEvent } from "react";
import { DeskCompanion } from "../components/DeskCompanion";
import { ManuscriptEditor } from "../components/ManuscriptEditor";
import { Field, GlanceFilter, glanceHit, linkSummary } from "../components/ui";
import { countWords } from "../lib/util";
import { useStory } from "../lib/store";
import { SCENE_STATUSES, type ManuscriptFont, type Scene } from "../types";

export function HearthView() {
  const story = useStory();
  const scene = story.project.scenes.find((item) => item.id === story.selectedSceneId) ?? story.project.scenes[0];
  const words = scene ? countWords(scene.body) : 0;
  const { manuscriptFont, manuscriptScale } = story.project.comfort;
  const fontFamily = manuscriptFont === "sans" ? "var(--sans)" : manuscriptFont === "clear" ? "var(--clear)" : "var(--serif)";
  const trash = story.project.trash ?? [];
  const [trashOpen, setTrashOpen] = useState(false);
  const [glance, setGlance] = useState("");
  type DropSpot = { id: string; kind: "chapter" | "scene"; place: "before" | "after" };
  const [drag, setDrag] = useState<{ kind: "chapter" | "scene"; id: string } | null>(null);
  const [over, setOver] = useState<DropSpot | null>(null);
  const dragRef = useRef(drag);
  const overRef = useRef(over);
  const chapters = story.project.chapters.slice().sort((a, b) => a.order - b.order);

  const rememberOver = (spot: typeof over) => {
    const same = overRef.current?.id === spot?.id && overRef.current?.kind === spot?.kind && overRef.current?.place === spot?.place;
    overRef.current = spot;
    if (!same) setOver(spot);
  };

  const spotAt = (x: number, y: number): DropSpot | null => {
    const current = dragRef.current;
    const hit = document.elementFromPoint(x, y);
    if (!current || !hit) return null;
    if (current.kind === "chapter") {
      const block = hit.closest<HTMLElement>("[data-chapter-block]");
      const id = block?.dataset.chapterBlock;
      if (!block || !id) return null;
      const rect = block.getBoundingClientRect();
      const place = y < rect.top + rect.height / 2 ? "before" : "after";
      return { id, kind: "chapter" as const, place };
    }
    const row = hit.closest<HTMLElement>("[data-binder-id]");
    const id = row?.dataset.binderId;
    const kind = row?.dataset.binderKind === "chapter" ? "chapter" : row?.dataset.binderKind === "scene" ? "scene" : null;
    if (!row || !id || !kind) return null;
    const rect = row.getBoundingClientRect();
    const place = y < rect.top + rect.height / 2 ? "before" : "after";
    return { id, kind, place };
  };

  const finishDrag = () => {
    const current = dragRef.current;
    const spot = overRef.current;
    dragRef.current = null;
    overRef.current = null;
    setDrag(null);
    setOver(null);
    if (!current || !spot || spot.id === current.id) return;
    if (current.kind === "chapter") {
      const from = chapters.findIndex((chapter) => chapter.id === current.id);
      let to = chapters.findIndex((chapter) => chapter.id === spot.id);
      if (from < 0 || to < 0) return;
      if (spot.place === "after") to += 1;
      if (from < to) to -= 1;
      if (to !== from) story.placeChapter(current.id, to);
      return;
    }
    if (spot.kind === "chapter") {
      const count = story.project.scenes.filter((item) => item.chapterId === spot.id).length;
      story.placeScene(current.id, spot.id, spot.place === "after" ? count : 0);
      return;
    }
    const target = story.project.scenes.find((item) => item.id === spot.id);
    if (!target) return;
    const siblings = story.project.scenes.filter((item) => item.chapterId === target.chapterId).sort((a, b) => a.order - b.order);
    const from = siblings.findIndex((item) => item.id === current.id);
    let to = siblings.findIndex((item) => item.id === spot.id);
    if (spot.place === "after") to += 1;
    if (from >= 0 && from < to) to -= 1;
    story.placeScene(current.id, target.chapterId, to);
  };

  const onGripDown = (event: PointerEvent<HTMLButtonElement>, kind: "chapter" | "scene", id: string) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const next = { kind, id };
    dragRef.current = next;
    setDrag(next);
  };

  const onGripMove = (event: PointerEvent<HTMLButtonElement>) => {
    if (!dragRef.current || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    rememberOver(spotAt(event.clientX, event.clientY));
  };

  const onGripUp = (event: PointerEvent<HTMLButtonElement>) => {
    if (!dragRef.current) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    rememberOver(spotAt(event.clientX, event.clientY));
    finishDrag();
  };

  const update = (patch: Partial<Scene>) => {
    if (!scene) return;
    story.saveScene({ ...scene, ...patch });
  };

  return (
    <div className={story.focusMode ? "hearth focus" : "hearth"}>
      <aside className="list-pane binder">
        <button className="btn full" onClick={story.addChapter}>
          Add chapter
        </button>
        <GlanceFilter
          noun="scenes"
          characters={story.project.characters}
          lore={story.project.lore}
          value={glance}
          onChange={setGlance}
        />
        {chapters.map((chapter) => {
          const scenes = story.project.scenes.filter((item) => item.chapterId === chapter.id).sort((a, b) => a.order - b.order);
          const chapterOpen = scenes.some((item) => item.id === scene?.id);
          return (
            <div
              key={chapter.id}
              data-chapter-block={chapter.id}
              className={[
                "group",
                "binder-chapter",
                chapterOpen ? "has-open" : "",
                drag?.kind === "chapter" && drag.id === chapter.id ? "is-dragging" : "",
                over && drag?.kind === "chapter" && over.id === chapter.id ? `drop-${over.place}` : "",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              <div className={["binder-head", over && drag?.kind === "scene" && over.kind === "chapter" && over.id === chapter.id ? `drop-${over.place}` : ""].filter(Boolean).join(" ")} data-binder-id={chapter.id} data-binder-kind="chapter">
                <button
                  type="button"
                  className="binder-grip"
                  aria-label={`Reorder ${chapter.title}. Alt and the arrow keys move it.`}
                  aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
                  onPointerDown={(event) => onGripDown(event, "chapter", chapter.id)}
                  onPointerMove={onGripMove}
                  onPointerUp={onGripUp}
                  onPointerCancel={onGripUp}
                  onKeyDown={(event) => {
                    if (!event.altKey) return;
                    if (event.key === "ArrowUp") {
                      event.preventDefault();
                      story.moveChapter(chapter.id, -1);
                    }
                    if (event.key === "ArrowDown") {
                      event.preventDefault();
                      story.moveChapter(chapter.id, 1);
                    }
                  }}
                >
                  <Grip />
                </button>
                <p className="eyebrow">{chapter.title}</p>
                <button type="button" className="text-btn" onClick={() => story.addScene(chapter.id)}>
                  + scene
                </button>
              </div>
              {scenes.map((item) => {
                const hit = glanceHit(glance, item.characterIds, item.loreIds);
                const linked = [
                  ...item.characterIds.map((id) => story.project.characters.find((character) => character.id === id)?.name || ""),
                  ...item.loreIds.map((id) => story.project.lore.find((entry) => entry.id === id)?.title || ""),
                ].filter(Boolean);
                const selected = item.id === scene?.id;
                return (
                  <div
                    key={item.id}
                    data-binder-id={item.id}
                    data-binder-kind="scene"
                    className={[
                      "binder-row",
                      selected ? "is-open" : "",
                      drag?.kind === "scene" && drag.id === item.id ? "is-dragging" : "",
                      over && drag?.kind === "scene" && over.kind === "scene" && over.id === item.id ? `drop-${over.place}` : "",
                      glance && hit ? "glance-hit" : "",
                      glance && !hit ? "glance-miss" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  >
                    <button
                      type="button"
                      className="binder-grip"
                      aria-label={`Reorder ${item.title}. Alt and the arrow keys move it.`}
                      aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
                      onPointerDown={(event) => onGripDown(event, "scene", item.id)}
                      onPointerMove={onGripMove}
                      onPointerUp={onGripUp}
                      onPointerCancel={onGripUp}
                      onKeyDown={(event) => {
                        if (!event.altKey) return;
                        if (event.key === "ArrowUp") {
                          event.preventDefault();
                          story.moveScene(item.id, -1);
                        }
                        if (event.key === "ArrowDown") {
                          event.preventDefault();
                          story.moveScene(item.id, 1);
                        }
                      }}
                    >
                      <Grip />
                    </button>
                    <button type="button" className={selected ? "list-item on" : "list-item"} onClick={() => story.selectScene(item.id)}>
                      <strong>{item.title}</strong>
                      <span>
                        {item.status} · {countWords(item.body)} words
                      </span>
                      {linked.length ? <span className="list-links">{linkSummary(linked)}</span> : null}
                    </button>
                  </div>
                );
              })}
            </div>
          );
        })}
        <div className={trashOpen ? "hearth-trash open" : "hearth-trash"}>
          <div className="row spread hearth-trash-head">
            <button
              type="button"
              className="hearth-trash-toggle"
              aria-expanded={trashOpen}
              onClick={() => setTrashOpen((open) => !open)}
            >
              <span className="eyebrow">Set aside ({trash.length})</span>
              <em>{trashOpen ? "Hide" : "Show"}</em>
            </button>
            {trashOpen && trash.length ? (
              <button
                type="button"
                className="text-btn"
                onClick={() => {
                  if (confirm("Permanently discard every scene set aside?")) story.emptyTrash();
                }}
              >
                Empty
              </button>
            ) : null}
          </div>
          {trashOpen ? (
            trash.length === 0 ? (
              <p className="muted hearth-trash-empty">Scenes you set aside wait here.</p>
            ) : (
              trash.map((entry) => (
                <div key={entry.scene.id} className="hearth-trash-item">
                  <div>
                    <strong>{entry.scene.title}</strong>
                    <span>
                      {entry.chapterTitle} · {countWords(entry.scene.body)} words
                    </span>
                  </div>
                  <div className="row wrap">
                    <button type="button" className="text-btn" onClick={() => story.recoverScene(entry.scene.id)}>
                      Recover
                    </button>
                    <button
                      type="button"
                      className="text-btn danger-text"
                      onClick={() => {
                        if (confirm(`Discard “${entry.scene.title}” forever?`)) story.discardTrashedScene(entry.scene.id);
                      }}
                    >
                      Discard
                    </button>
                  </div>
                </div>
              ))
            )
          ) : null}
        </div>
      </aside>
      {scene ? (
        <section className="page">
          <div className="editor-head">
            <input className="title-input" value={scene.title} onChange={(e) => update({ title: e.target.value })} />
            <div className="row">
              <select
                className="hearth-status"
                aria-label="Scene status"
                value={scene.status}
                onChange={(e) => update({ status: e.target.value as Scene["status"] })}
              >
                {SCENE_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
              <label className="hearth-font">
                <span>Font</span>
                <select
                  aria-label="Manuscript font"
                  value={manuscriptFont}
                  onChange={(e) => story.setComfort({ manuscriptFont: e.target.value as ManuscriptFont })}
                >
                  <option value="serif">Fraunces</option>
                  <option value="sans">Nunito</option>
                  <option value="clear">Atkinson</option>
                </select>
              </label>
              <label className="hearth-size">
                <span>Size</span>
                <input
                  type="range"
                  min={0.7}
                  max={1.6}
                  step={0.05}
                  aria-label="Manuscript size"
                  value={manuscriptScale}
                  onChange={(e) => story.setComfort({ manuscriptScale: Number(e.target.value) })}
                />
              </label>
              <button className="btn" onClick={() => story.setFocusMode(!story.focusMode)}>
                {story.focusMode ? "Show the room" : "Focus"}
              </button>
            </div>
          </div>
          <ManuscriptEditor
            key={scene.id}
            value={scene.body}
            onChange={(body) => update({ body })}
            fontFamily={fontFamily}
            fontSize={`${manuscriptScale}rem`}
            placeholder="Write the piece that is alive. Structure can come later."
          />
          <footer className="page-meta">
            <span>
              {words.toLocaleString()} / {scene.goal.toLocaleString()} words
            </span>
            <span>{story.project.lampLit ? `Session ${story.sessionWords} words` : "Lamp resting"}</span>
            <button
              type="button"
              className="btn"
              disabled={!story.sceneUndoDepth}
              onClick={() => story.undoSceneBody()}
              title="Restore an earlier version of this scene (up to 10)"
            >
              Undo
            </button>
            <label>
              Goal
              <input
                type="number"
                min={50}
                value={scene.goal}
                onChange={(e) => update({ goal: Number(e.target.value) })}
              />
            </label>
          </footer>
          <DeskCompanion scene={scene} />
          <aside className="context">
          <h3>On the desk</h3>
          <Field label="People in the scene" hint="Who is on stage in this scene. The list is for you, and Lumen can read it when you ask for help.">
            <div className="chip-row">
              {story.project.characters.map((character) => {
                const on = scene.characterIds.includes(character.id);
                return (
                  <button
                    key={character.id}
                    type="button"
                    aria-pressed={on}
                    className={on ? "chip pick on" : "chip pick"}
                    onClick={() =>
                      update({
                        characterIds: on
                          ? scene.characterIds.filter((id) => id !== character.id)
                          : [...scene.characterIds, character.id],
                      })
                    }
                  >
                    {character.name}
                  </button>
                );
              })}
            </div>
          </Field>
          <Field
            label="Lore within reach"
            hint="Within reach means these notes belong to this scene and stay beside it while you write. Lumen can use them when you ask."
          >
            <div className="chip-row">
              {story.project.lore.map((entry) => {
                const on = scene.loreIds.includes(entry.id);
                return (
                  <button
                    key={entry.id}
                    type="button"
                    aria-pressed={on}
                    className={on ? "chip pick on" : "chip pick"}
                    onClick={() =>
                      update({
                        loreIds: on ? scene.loreIds.filter((id) => id !== entry.id) : [...scene.loreIds, entry.id],
                      })
                    }
                  >
                    {entry.title}
                  </button>
                );
              })}
            </div>
          </Field>
          <button className="btn danger" onClick={() => story.setAsideScene(scene.id)}>
            Set this scene aside
          </button>
          </aside>
        </section>
      ) : (
        <section className="card">Add a scene when you are ready.</section>
      )}
    </div>
  );
}

function Grip() {
  return (
    <svg viewBox="0 0 10 16" width="10" height="16" aria-hidden="true" fill="currentColor">
      <circle cx="2.5" cy="3" r="1.2" />
      <circle cx="7.5" cy="3" r="1.2" />
      <circle cx="2.5" cy="8" r="1.2" />
      <circle cx="7.5" cy="8" r="1.2" />
      <circle cx="2.5" cy="13" r="1.2" />
      <circle cx="7.5" cy="13" r="1.2" />
    </svg>
  );
}
