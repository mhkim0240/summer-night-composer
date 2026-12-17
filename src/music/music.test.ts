import { Midi } from '@tonejs/midi';
import { describe, expect, it } from 'vitest';
import { cellsFromNotes, notesFromCells } from './melody';
import { projectToMidi } from './midi';
import { freshPreset, transposeProject } from './project-edit';
import { createSummerNightProject } from './preset';
import { projectFromJson, projectToJson } from './sanitize';
import { buildScore } from './score';
import { chordSymbol, sectionBeats, walkingPitchClasses } from './theory';

function shape(project: ReturnType<typeof createSummerNightProject>) {
  return project.sections.map((section) =>
    project.melody
      .filter((note) => note.sectionId === section.id)
      .map((note) => [note.midi, note.startBeat, note.durationBeats]),
  );
}

describe('summer night preset', () => {
  const project = createSummerNightProject();

  it('opens in E major, 117 BPM, and 3/4 sections', () => {
    expect(project.key).toBe(4);
    expect(project.bpm).toBe(117);
    expect(project.name).toBe('여름밤 3/4');
    expect(project.sections.map((section) => section.kind)).toEqual([
      'verse',
      'prechorus',
      'chorus',
      'bridge',
      'outro',
    ]);
    expect(
      project.sections.map((section) => section.chords.map((chord) => chordSymbol(chord.root, chord.quality))),
    ).toEqual([
      ['Emaj7', 'Aadd9'],
      ['F#m7', 'B7'],
      ['E', 'Amaj7'],
      ['G#m7', 'C#7', 'F#m7', 'B7', 'E'],
      ['Emaj7'],
    ]);
    expect(project.sections.map((section) => section.bassMode)).toEqual([
      'walking',
      'root',
      'pedal',
      'root',
      'root',
    ]);
    expect(project.sections[4].playBass).toBe(false);
    expect(project.sections[4].playDrums).toBe(false);
    expect(project.sections[4].playGuitar).toBe(true);
    expect(project.sections[4].playPad).toBe(true);
  });

  it('walks E–F#–G#–A and turns around A–B–A', () => {
    expect(walkingPitchClasses(4, 9, 4, 4)).toEqual([4, 6, 8, 9]);
    expect(walkingPitchClasses(9, 6, 4, 4)).toEqual([9, 9, 11, 9]);
  });

  it('renders walking bass, pedal bass, and a fading outro without drums', () => {
    const score = buildScore(project, 1);
    const verseBeats = sectionBeats(project.sections[0]);
    const verseBass = score.filter((note) => note.track === 'bass' && note.timeBeats < verseBeats - 0.1);
    expect(verseBass.map((note) => note.midi % 12)).toEqual([4, 6, 8, 9, 9, 9, 11, 9]);

    const chorusStart = sectionBeats(project.sections[0]) + sectionBeats(project.sections[1]);
    const pedal = score.filter(
      (note) => note.track === 'bass' && note.timeBeats >= chorusStart - 0.05 && note.timeBeats < chorusStart + 2.8,
    );
    expect(pedal.map((note) => note.midi % 12)).toEqual([4, 11, 4]);

    const outroStart =
      project.sections.slice(0, 4).reduce((sum, section) => sum + sectionBeats(section), 0);
    const outro = score.filter((note) => note.timeBeats >= outroStart - 0.05);
    expect(outro.some((note) => note.track === 'bass' || note.track === 'kick' || note.track === 'brush')).toBe(false);
    const guitar = outro.filter((note) => note.track === 'guitar');
    expect(guitar.length).toBeGreaterThan(2);
    expect(guitar[guitar.length - 1].velocity).toBeLessThan(guitar[0].velocity);
    expect(outro.some((note) => note.track === 'pad')).toBe(true);
  });

  it('writes a deterministic scale-locked melody', () => {
    const again = createSummerNightProject();
    expect(shape(project)).toEqual(shape(again));
    for (const note of project.melody) {
      expect([0, 2, 4, 5, 7, 9, 11]).toContain((note.midi - project.key + 120) % 12);
      expect(note.durationBeats).toBeGreaterThan(0);
    }
    expect(project.melody.length).toBeGreaterThan(12);
  });
});

describe('edits and files', () => {
  it('transposes chords and melody by the shortest path', () => {
    const project = createSummerNightProject();
    const lifted = transposeProject(project, 9);
    expect(lifted.key).toBe(9);
    expect(lifted.sections[0].chords[0].root).toBe(9);
    expect(lifted.sections[0].chords[1].root).toBe(2);
    expect(lifted.melody[0].midi - project.melody[0].midi).toBe(5);
    expect(transposeProject(project, 4)).toBe(project);
  });

  it('round-trips project JSON and exports a 3/4 MIDI file', () => {
    const project = freshPreset();
    const loaded = projectFromJson(projectToJson(project));
    expect(loaded?.bpm).toBe(117);
    expect(loaded?.sections).toHaveLength(5);
    expect(projectFromJson('{')).toBeNull();

    const parsed = new Midi(projectToMidi(project));
    expect(parsed.header.tempos[0].bpm).toBeCloseTo(117, 2);
    expect(parsed.header.timeSignatures[0].timeSignature).toEqual([3, 4]);
    expect(parsed.tracks).toHaveLength(5);
    expect(parsed.tracks.reduce((sum, track) => sum + track.notes.length, 0)).toBeGreaterThan(30);
    expect(parsed.tracks[0].notes.length).toBeGreaterThan(0);
    expect(parsed.tracks[4].channel).toBe(9);
  });

  it('merges piano-roll cells into sustained notes', () => {
    const notes = notesFromCells('section', [
      { midi: 64, eighth: 0 },
      { midi: 64, eighth: 1 },
      { midi: 64, eighth: 2 },
      { midi: 67, eighth: 4 },
    ]);
    expect(notes).toMatchObject([
      { midi: 64, startBeat: 0, durationBeats: 1.5 },
      { midi: 67, startBeat: 2, durationBeats: 0.5 },
    ]);
    expect(cellsFromNotes(notes)).toEqual([
      { midi: 64, eighth: 0 },
      { midi: 64, eighth: 1 },
      { midi: 64, eighth: 2 },
      { midi: 67, eighth: 4 },
    ]);
  });
});
