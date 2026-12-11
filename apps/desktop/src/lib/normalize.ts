import { createSeed } from "../seed";
import { normalizeCalendar } from "./calendar";
import { DEFAULT_BOND_KINDS, SCENE_STATUSES, type BondKind, type CalendarMonth, type Character, type Comfort, type LoreEntry, type ManuscriptFont, type Project, type ReaderSkin, type Scene, type SceneStatus, type TrashedScene, type VisionBoard, type VisionCard, type VisionKind } from "../types";

const VISION_KINDS: VisionKind[] = ["note", "person", "lore", "thread", "scene", "photo", "music"];

function normalizeOneBoard(board: Partial<VisionBoard> | undefined, index: number): VisionBoard {
  const cards = (board?.cards ?? []).map((card) => ({
    ...card,
    kind: VISION_KINDS.includes(card.kind) ? card.kind : "note",
    refId: card.refId ?? "",
    note: card.note ?? "",
    media: card.media ?? "",
    x: Number.isFinite(card.x) ? card.x : 80,
    y: Number.isFinite(card.y) ? card.y : 80,
  }));
  return {
    id: board?.id?.trim() || (index === 0 ? "board" : `board-${index}`),
    name: board?.name?.trim() || (index === 0 ? "Board" : `Board ${index + 1}`),
    cards,
    edges: board?.edges ?? [],
  };
}

/** Every vision board on a story, including saves from before boards had names. */
export function listVisionBoards(project: Pick<Project, "vision" | "visionBoards">): VisionBoard[] {
  const source = project.visionBoards?.length ? project.visionBoards : [project.vision];
  const seen = new Set<string>();
  return source.map((board, index) => {
    const next = normalizeOneBoard(board, index);
    if (seen.has(next.id)) next.id = `${next.id}-${index}`;
    seen.add(next.id);
    return next;
  });
}

export function allVisionCards(project: Pick<Project, "vision" | "visionBoards">): VisionCard[] {
  return listVisionBoards(project).flatMap((board) => board.cards);
}

const MANUSCRIPT_FONTS: ManuscriptFont[] = ["serif", "sans", "clear"];
const READER_SKINS: ReaderSkin[] = ["gilded", "illuminated", "glow"];

function normalizeComfort(comfort: Comfort | undefined): Comfort {
  const base = createSeed().comfort;
  const scale = Number(comfort?.manuscriptScale);
  const font = comfort?.manuscriptFont;
  const skin = comfort?.readerSkin;
  return {
    ...base,
    ...comfort,
    customPlugins: comfort?.customPlugins ?? base.customPlugins,
    manuscriptScale: Number.isFinite(scale) ? Math.min(1.6, Math.max(0.7, scale)) : base.manuscriptScale,
    manuscriptFont: MANUSCRIPT_FONTS.includes(font as ManuscriptFont) ? (font as ManuscriptFont) : "serif",
    readerSkin: READER_SKINS.includes(skin as ReaderSkin) ? (skin as ReaderSkin) : "gilded",
  };
}

export function normalizeProject(project: Project): Project {
  const months: CalendarMonth[] = (project.months ?? []).map((month, index) => ({
    id: month.id || `month-${index}`,
    name: month.name || `Month ${index + 1}`,
    days: Math.max(1, Number(month.days) || 28),
  }));
  const characters: Character[] = (project.characters ?? []).map((character, index) => ({
    ...character,
    image: character.image ?? "",
    x: Number.isFinite(character.x) ? character.x : 80 + (index % 3) * 240,
    y: Number.isFinite(character.y) ? character.y : 80 + Math.floor(index / 3) * 180,
  }));
  const bondKinds: BondKind[] = (project.bondKinds?.length ? project.bondKinds : DEFAULT_BOND_KINDS).map((kind, index) => ({
    id: kind.id || `kind-${index}`,
    name: kind.name?.trim() || "Bond",
  }));
  for (const bond of project.relationships ?? []) {
    const known = bondKinds.some((kind) => kind.id === bond.kind || kind.name === bond.kind);
    if (bond.kind && !known) bondKinds.push({ id: `kind-${bondKinds.length}`, name: bond.kind });
  }
  const relationships = (project.relationships ?? []).map((bond) => {
    const match = bondKinds.find((kind) => kind.id === bond.kind || kind.name === bond.kind);
    return { ...bond, kind: match?.id ?? bondKinds[0].id };
  });
  const lore: LoreEntry[] = (project.lore ?? []).map((entry) => ({ ...entry, image: entry.image ?? "" }));
  let visionBoards = listVisionBoards(project);
  if (project.id === "lantern-tide" && visionBoards.length === 1 && visionBoards[0].cards.length === 0 && visionBoards[0].edges.length === 0) {
    visionBoards = [normalizeOneBoard(createSeed().vision, 0)];
  }
  const activeVisionId = visionBoards.some((board) => board.id === project.activeVisionId) ? project.activeVisionId : visionBoards[0].id;
  const vision = visionBoards.find((board) => board.id === activeVisionId) ?? visionBoards[0];
  const trash: TrashedScene[] = (project.trash ?? [])
    .map((entry) => normalizeTrashedScene(entry))
    .filter((entry): entry is TrashedScene => Boolean(entry));
  const legacy = project as Project & { mood?: unknown; eraName?: string; year?: number };
  const { mood: _legacyMood, eraName: _legacyEra, year: _legacyYear, ...rest } = legacy;
  const finalMonths = months.length ? months : [{ id: "month-0", name: "Firstmonth", days: 28 }];
  return {
    ...rest,
    comfort: normalizeComfort(project.comfort),
    months: finalMonths,
    calendar: normalizeCalendar(project.calendar, finalMonths, { eraName: legacy.eraName, year: legacy.year }),
    events: (project.events ?? []).map((event) => ({
      ...event,
      monthIndex: Math.min(Math.max(0, Math.trunc(Number(event.monthIndex)) || 0), finalMonths.length - 1),
      day: Math.max(1, Math.trunc(Number(event.day)) || 1),
      year: Number.isFinite(event.year) ? Math.trunc(event.year) : 1,
      undated: event.undated ? true : undefined,
      characterIds: Array.isArray(event.characterIds) ? event.characterIds : [],
      loreIds: Array.isArray(event.loreIds) ? event.loreIds : [],
      image: event.image ?? "",
    })),
    characters,
    lore,
    bondKinds,
    relationships,
    trash,
    vision,
    visionBoards,
    activeVisionId,
  };
}

function normalizeScene(scene: Partial<Scene> | undefined): Scene | null {
  if (!scene?.id) return null;
  const status = scene.status;
  return {
    id: scene.id,
    chapterId: scene.chapterId || "",
    title: scene.title?.trim() || "Untitled scene",
    status: SCENE_STATUSES.includes(status as SceneStatus) ? (status as SceneStatus) : "Draft",
    body: scene.body ?? "",
    goal: Math.max(50, Number(scene.goal) || 500),
    characterIds: Array.isArray(scene.characterIds) ? scene.characterIds : [],
    loreIds: Array.isArray(scene.loreIds) ? scene.loreIds : [],
    order: Number.isFinite(scene.order) ? Number(scene.order) : 0,
  };
}

function normalizeTrashedScene(entry: Partial<TrashedScene> | undefined): TrashedScene | null {
  const scene = normalizeScene(entry?.scene);
  if (!scene) return null;
  return {
    scene,
    chapterTitle: entry?.chapterTitle?.trim() || "Chapter",
    trashedAt: entry?.trashedAt || new Date().toISOString(),
  };
}
