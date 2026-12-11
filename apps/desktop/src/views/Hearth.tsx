import { useState } from "react";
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
  const chapters = story.project.chapters.slice().sort((a, b) => a.order - b.order);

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
        {chapters.map((chapter, index) => {
          const scenes = story.project.scenes.filter((item) => item.chapterId === chapter.id).sort((a, b) => a.order - b.order);
          return (
            <div key={chapter.id} className="group">
              <div className="binder-head">
                <p className="eyebrow">{chapter.title}</p>
                <div className="nudge row">
                  <button type="button" aria-label={`Move ${chapter.title} earlier`} disabled={index === 0} onClick={() => story.moveChapter(chapter.id, -1)}>
                    ↑
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${chapter.title} later`}
                    disabled={index === chapters.length - 1}
                    onClick={() => story.moveChapter(chapter.id, 1)}
                  >
                    ↓
                  </button>
                  <button type="button" className="text-btn" onClick={() => story.addScene(chapter.id)}>
                    + scene
                  </button>
                </div>
              </div>
              {scenes.map((item, sceneIndex) => {
                const hit = glanceHit(glance, item.characterIds, item.loreIds);
                const names = linkSummary([
                  ...item.characterIds.map((id) => story.project.characters.find((character) => character.id === id)?.name || ""),
                  ...item.loreIds.map((id) => story.project.lore.find((entry) => entry.id === id)?.title || ""),
                ]);
                return (
                  <div key={item.id} className={["list-row", glance && hit ? "glance-hit" : "", glance && !hit ? "glance-miss" : ""].filter(Boolean).join(" ")}>
                    <button
                      className={item.id === scene?.id ? "list-item on" : "list-item"}
                      onClick={() => story.selectScene(item.id)}
                    >
                      <strong>{item.title}</strong>
                      <span>
                        {item.status} · {countWords(item.body)} words
                      </span>
                      <span className="list-links">{names}</span>
                    </button>
                    <div className="nudge">
                      <button type="button" aria-label={`Move ${item.title} up`} disabled={sceneIndex === 0} onClick={() => story.moveScene(item.id, -1)}>
                        ↑
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${item.title} down`}
                        disabled={sceneIndex === scenes.length - 1}
                        onClick={() => story.moveScene(item.id, 1)}
                      >
                        ↓
                      </button>
                    </div>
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
