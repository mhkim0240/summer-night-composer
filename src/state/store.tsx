import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  addChord,
  deleteChord,
  deleteSection,
  duplicateSection,
  freshPreset,
  insertSection,
  moveSection,
  replaceSectionMelody,
  transposeProject,
  updateChord,
} from '../music/project-edit';
import { createSummerNightProject } from '../music/preset';
import { projectFromJson, projectToJson } from '../music/sanitize';
import type { BassMode, ChordBlock, ChordQuality, DrumPattern, GuitarPattern, MelodyNote, Mixer, Project, Section, SectionKind, TrackId } from '../music/types';
import { cellsFromNotes, notesFromCells } from '../music/melody';
import { readAutosave, writeAutosave } from '../persistence/files';

export type TabId = 'arrange' | 'melody' | 'rhythm' | 'export';

interface Store {
  project: Project;
  sectionId: string;
  chordId: string;
  tab: TabId;
  toast: string | null;
  savedAt: number | null;
  setTab: (tab: TabId) => void;
  flash: (message: string) => void;
  setBpm: (bpm: number) => void;
  setKey: (key: number) => void;
  setName: (name: string) => void;
  selectSection: (sectionId: string) => void;
  selectChord: (chordId: string) => void;
  addSection: (kind: SectionKind) => void;
  duplicate: () => void;
  move: (direction: -1 | 1) => void;
  removeSection: () => void;
  patchSection: (patch: Partial<Section>) => void;
  setBassMode: (mode: BassMode) => void;
  setPattern: (pattern: GuitarPattern) => void;
  setQuality: (quality: ChordQuality) => void;
  toggleSlash: () => void;
  setBars: (bars: number) => void;
  applySuggestion: (root: number, quality: ChordQuality) => void;
  addChordToSection: () => void;
  removeChord: () => void;
  toggleDrum: (lane: keyof DrumPattern, index: number) => void;
  resetDrums: () => void;
  setChannel: (track: TrackId, patch: Partial<Mixer[TrackId]>) => void;
  setMix: (patch: Partial<Pick<Mixer, 'reverb' | 'width' | 'humanize' | 'swing'>>) => void;
  toggleCell: (midi: number, eighth: number) => void;
  generateMelody: () => void;
  loadProject: (project: Project) => void;
  resetPreset: () => void;
}

const StoreContext = createContext<Store | null>(null);

function initialProject(): Project {
  const saved = readAutosave();
  if (!saved) return createSummerNightProject();
  return projectFromJson(saved) ?? createSummerNightProject();
}

function selectionFor(project: Project, sectionId?: string, chordId?: string) {
  const section = project.sections.find((item) => item.id === sectionId) ?? project.sections[0];
  const chord = section.chords.find((item) => item.id === chordId) ?? section.chords[0];
  return { sectionId: section.id, chordId: chord.id };
}

export function ProjectProvider({ children }: { children: ReactNode }) {
  const [project, setProject] = useState<Project>(() => initialProject());
  const [sectionId, setSectionId] = useState(() => project.sections[0].id);
  const [chordId, setChordId] = useState(() => project.sections[0].chords[0].id);
  const [tab, setTab] = useState<TabId>('arrange');
  const [toast, setToast] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      writeAutosave(projectToJson(project));
      setSavedAt(Date.now());
    }, 400);
    return () => window.clearTimeout(timer);
  }, [project]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const api = useMemo<Store>(() => {
    const commit = (next: Project, nextSection = sectionId, nextChord = chordId) => {
      const selection = selectionFor(next, nextSection, nextChord);
      setProject(next);
      setSectionId(selection.sectionId);
      setChordId(selection.chordId);
    };
    const section = project.sections.find((item) => item.id === sectionId) ?? project.sections[0];
    const chord = section.chords.find((item) => item.id === chordId) ?? section.chords[0];

    return {
      project,
      sectionId: section.id,
      chordId: chord.id,
      tab,
      toast,
      savedAt,
      setTab,
      flash: setToast,
      setBpm: (bpm) => setProject({ ...project, bpm: Math.max(40, Math.min(200, Math.round(bpm))) }),
      setKey: (key) => commit(transposeProject(project, key)),
      setName: (name) => setProject({ ...project, name }),
      selectSection: (id) => {
        const found = project.sections.find((item) => item.id === id);
        if (!found) return;
        setSectionId(found.id);
        setChordId(found.chords[0].id);
      },
      selectChord: setChordId,
      addSection: (kind) => {
        const inserted = insertSection(project, kind, section.id);
        commit(inserted.project, inserted.sectionId);
      },
      duplicate: () => {
        const next = duplicateSection(project, section.id);
        const copy = next.sections[project.sections.findIndex((item) => item.id === section.id) + 1];
        commit(next, copy?.id);
      },
      move: (direction) => commit(moveSection(project, section.id, direction), section.id),
      removeSection: () => {
        if (project.sections.length <= 1) return;
        commit(deleteSection(project, section.id));
      },
      patchSection: (patch) =>
        commit({
          ...project,
          sections: project.sections.map((item) => (item.id === section.id ? { ...item, ...patch, id: item.id } : item)),
        }),
      setBassMode: (mode) =>
        commit({
          ...project,
          sections: project.sections.map((item) => (item.id === section.id ? { ...item, bassMode: mode } : item)),
        }),
      setPattern: (pattern) =>
        commit({
          ...project,
          sections: project.sections.map((item) => (item.id === section.id ? { ...item, guitarPattern: pattern } : item)),
        }),
      setQuality: (quality) => commit(updateChord(project, chord.id, { quality })),
      toggleSlash: () => {
        const interval = chord.quality === 'm' || chord.quality === 'm7' ? 3 : 4;
        const third = (chord.root + interval) % 12;
        commit(updateChord(project, chord.id, { slashBass: chord.slashBass == null ? third : null }));
      },
      setBars: (bars) => commit(updateChord(project, chord.id, { bars: Math.max(1, Math.min(8, bars)) })),
      applySuggestion: (root, quality) => commit(updateChord(project, chord.id, { root, quality })),
      addChordToSection: () => {
        const added = addChord(project, section.id);
        if (added) commit(added.project, section.id, added.chordId);
      },
      removeChord: () => commit(deleteChord(project, section.id, chord.id), section.id),
      toggleDrum: (lane, index) => {
        const drums: DrumPattern = {
          ...project.drums,
          [lane]: project.drums[lane].map((step, stepIndex) => (stepIndex === index ? !step : step)),
        };
        setProject({ ...project, drums });
      },
      resetDrums: () => setProject({ ...project, drums: freshPreset().drums }),
      setChannel: (track, patch) =>
        setProject({
          ...project,
          mixer: { ...project.mixer, [track]: { ...project.mixer[track], ...patch } },
        }),
      setMix: (patch) => setProject({ ...project, mixer: { ...project.mixer, ...patch } }),
      toggleCell: (midi, eighth) => {
        const existing = cellsFromNotes(project.melody.filter((note) => note.sectionId === section.id));
        const key = `${midi}:${eighth}`;
        const occupied = new Set(existing.map((cell) => `${cell.midi}:${cell.eighth}`));
        if (occupied.has(key)) occupied.delete(key);
        else occupied.add(key);
        const cells = [...occupied].map((entry) => {
          const [pitch, step] = entry.split(':');
          return { midi: Number(pitch), eighth: Number(step) };
        });
        const notes: MelodyNote[] = notesFromCells(section.id, cells);
        setProject({
          ...project,
          melody: [...project.melody.filter((note) => note.sectionId !== section.id), ...notes],
        });
      },
      generateMelody: () => commit(replaceSectionMelody(project, section.id, Date.now() % 100000)),
      loadProject: (next) => commit(next),
      resetPreset: () => commit(freshPreset()),
    };
  }, [project, sectionId, chordId, tab, toast, savedAt]);

  return <StoreContext.Provider value={api}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error('Store missing');
  return store;
}

export function useSelectedSection(): Section {
  const { project, sectionId } = useStore();
  return project.sections.find((section) => section.id === sectionId) ?? project.sections[0];
}

export function useSelectedChord(): ChordBlock {
  const section = useSelectedSection();
  const { chordId } = useStore();
  return section.chords.find((chord) => chord.id === chordId) ?? section.chords[0];
}
