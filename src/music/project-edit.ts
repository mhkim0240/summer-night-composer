import { generateMelody } from './melody';
import { createSection, createSummerNightProject } from './preset';
import type { ChordBlock, MelodyNote, Project, Section, SectionKind } from './types';
import { mod12 } from './theory';

export function transposeProject(project: Project, newKey: number): Project {
  const target = mod12(newKey);
  let delta = mod12(target - project.key);
  if (delta === 0) return project;
  if (delta > 6) delta -= 12;
  const shiftPc = (pitchClass: number) => mod12(pitchClass + delta);
  return {
    ...project,
    key: target,
    sections: project.sections.map((section) => ({
      ...section,
      chords: section.chords.map((chord) => ({
        ...chord,
        root: shiftPc(chord.root),
        slashBass: chord.slashBass == null ? null : shiftPc(chord.slashBass),
      })),
    })),
    melody: project.melody.map((note) => ({ ...note, midi: note.midi + delta })),
  };
}

export function duplicateSection(project: Project, sectionId: string): Project {
  const index = project.sections.findIndex((section) => section.id === sectionId);
  if (index < 0) return project;
  const source = project.sections[index];
  const copy: Section = {
    ...structuredClone(source),
    id: crypto.randomUUID(),
    chords: source.chords.map((chord) => ({ ...chord, id: crypto.randomUUID() })),
  };
  const melody: MelodyNote[] = project.melody
    .filter((note) => note.sectionId === source.id)
    .map((note) => ({ ...note, id: crypto.randomUUID(), sectionId: copy.id }));
  const sections = [...project.sections];
  sections.splice(index + 1, 0, copy);
  return { ...project, sections, melody: [...project.melody, ...melody] };
}

export function moveSection(project: Project, sectionId: string, direction: -1 | 1): Project {
  const index = project.sections.findIndex((section) => section.id === sectionId);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= project.sections.length) return project;
  const sections = [...project.sections];
  const [item] = sections.splice(index, 1);
  sections.splice(target, 0, item);
  return { ...project, sections };
}

export function deleteSection(project: Project, sectionId: string): Project {
  if (project.sections.length <= 1) return project;
  return {
    ...project,
    sections: project.sections.filter((section) => section.id !== sectionId),
    melody: project.melody.filter((note) => note.sectionId !== sectionId),
  };
}

export function insertSection(project: Project, kind: SectionKind, afterSectionId: string): { project: Project; sectionId: string } {
  const section = createSection(kind, project.key);
  const index = project.sections.findIndex((item) => item.id === afterSectionId);
  const sections = [...project.sections];
  sections.splice(index < 0 ? sections.length : index + 1, 0, section);
  const melody = generateMelody(section, project.key, Date.now() % 100000);
  return {
    project: { ...project, sections, melody: [...project.melody, ...melody] },
    sectionId: section.id,
  };
}

export function updateChord(project: Project, chordId: string, patch: Partial<ChordBlock>): Project {
  return {
    ...project,
    sections: project.sections.map((section) => ({
      ...section,
      chords: section.chords.map((chord) => (chord.id === chordId ? { ...chord, ...patch, id: chord.id } : chord)),
    })),
  };
}

export function addChord(project: Project, sectionId: string): { project: Project; chordId: string } | null {
  const section = project.sections.find((item) => item.id === sectionId);
  if (!section) return null;
  const last = section.chords[section.chords.length - 1];
  const chord: ChordBlock = {
    id: crypto.randomUUID(),
    root: last?.root ?? project.key,
    quality: last?.quality ?? 'maj7',
    bars: 2,
    slashBass: null,
  };
  return {
    chordId: chord.id,
    project: {
      ...project,
      sections: project.sections.map((item) =>
        item.id === sectionId ? { ...item, chords: [...item.chords, chord] } : item,
      ),
    },
  };
}

export function deleteChord(project: Project, sectionId: string, chordId: string): Project {
  const section = project.sections.find((item) => item.id === sectionId);
  if (!section || section.chords.length <= 1) return project;
  return {
    ...project,
    sections: project.sections.map((item) =>
      item.id === sectionId ? { ...item, chords: item.chords.filter((chord) => chord.id !== chordId) } : item,
    ),
  };
}

export function replaceSectionMelody(project: Project, sectionId: string, seed: number): Project {
  const section = project.sections.find((item) => item.id === sectionId);
  if (!section) return project;
  const generated = generateMelody(section, project.key, seed);
  return {
    ...project,
    melody: [...project.melody.filter((note) => note.sectionId !== sectionId), ...generated],
  };
}

export function freshPreset(): Project {
  return createSummerNightProject();
}
