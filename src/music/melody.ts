import type { MelodyNote, Section } from './types';
import {
  chordAtBeat,
  chordPitchClasses,
  isDiatonic,
  midiNear,
  mulberry32,
  quantizeEighth,
  sectionBeats,
  tensionKind,
} from './theory';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function nearestPitchClass(scale: number[], from: number, accept: (pitchClass: number) => boolean): number {
  for (let radius = 0; radius < scale.length; radius += 1) {
    const up = from + radius;
    const down = from - radius;
    if (up < scale.length && accept(scale[up] % 12)) return up;
    if (down >= 0 && accept(scale[down] % 12)) return down;
  }
  return from;
}

/**
 * Gentle stepwise melody over one section. Strong beats prefer chord tones;
 * weak beats may lean on the 9th or major 7th before stepping away.
 */
export function generateMelody(section: Section, key: number, seed: number): MelodyNote[] {
  if (section.chords.length === 0) return [];
  const rng = mulberry32(seed);
  const tonic = midiNear(key, 64);
  const scale: number[] = [];
  for (let midi = tonic; midi <= tonic + 14; midi += 1) {
    if (isDiatonic(midi, key)) scale.push(midi);
  }
  if (scale.length < 5) return [];

  const total = sectionBeats(section);
  const notes: MelodyNote[] = [];
  let beat = 0;
  let index = scale.findIndex((midi) => midi % 12 === (key + 4) % 12);
  if (index < 0) index = Math.min(2, scale.length - 1);

  while (beat < total - 0.49) {
    const before = beat;
    const barPos = beat % 3;
    if (barPos > 2.01 && rng() < 0.58) {
      beat = Math.floor(beat / 3) * 3 + 3;
      if (beat <= before) beat = before + 0.5;
      continue;
    }

    const chord = chordAtBeat(section, Math.min(beat, total - 0.01));
    const tones = new Set(chordPitchClasses(chord));
    let direction = rng() < 0.56 ? 1 : -1;
    if (index > scale.length - 3) direction = -1;
    if (index < 2) direction = 1;
    const leap = rng() < 0.8 ? 1 : 2;
    let next = clamp(index + direction * leap, 0, scale.length - 1);
    if (barPos < 0.01) {
      next = nearestPitchClass(scale, next, (pitchClass) => tones.has(pitchClass));
    } else if (rng() < 0.28) {
      next = nearestPitchClass(scale, next, (pitchClass) => {
        const kind = tensionKind(pitchClass, key);
        return kind === 'ninth' || kind === 'maj7';
      });
    }

    const requested = barPos < 0.01 ? (rng() < 0.72 ? 1 : 1.5) : rng() < 0.6 ? 0.5 : 1;
    let end = Math.min(total, quantizeEighth(beat + requested));
    const barEnd = Math.floor(beat / 3) * 3 + 3;
    if (end > barEnd && rng() < 0.65) end = Math.min(total, barEnd);
    if (end - beat < 0.5) {
      beat = quantizeEighth(before + 0.5);
      index = next;
      if (beat <= before) beat = before + 0.5;
      continue;
    }

    notes.push({
      id: crypto.randomUUID(),
      sectionId: section.id,
      startBeat: quantizeEighth(beat),
      durationBeats: quantizeEighth(end - beat),
      midi: scale[next],
    });
    index = next;
    beat = quantizeEighth(end);
    if (rng() < 0.12) beat = quantizeEighth(beat + 0.5);
    if (beat <= before) beat = before + 0.5;
  }

  return notes;
}

export interface MelodyCell {
  midi: number;
  eighth: number;
}

/** Merge an eighth-note grid back into sustained notes. */
export function notesFromCells(sectionId: string, cells: MelodyCell[]): MelodyNote[] {
  const byPitch = new Map<number, number[]>();
  for (const cell of cells) {
    const list = byPitch.get(cell.midi) ?? [];
    list.push(cell.eighth);
    byPitch.set(cell.midi, list);
  }
  const notes: MelodyNote[] = [];
  for (const [midi, eighths] of byPitch) {
    const sorted = [...eighths].sort((a, b) => a - b);
    let runStart = sorted[0];
    let previous = sorted[0];
    const flush = (endExclusive: number) => {
      notes.push({
        id: crypto.randomUUID(),
        sectionId,
        startBeat: runStart / 2,
        durationBeats: (endExclusive - runStart) / 2,
        midi,
      });
    };
    for (let index = 1; index <= sorted.length; index += 1) {
      const current = sorted[index];
      if (current !== previous + 1) {
        flush(previous + 1);
        runStart = current;
      }
      previous = current;
    }
  }
  return notes.sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);
}

export function cellsFromNotes(notes: MelodyNote[]): MelodyCell[] {
  const cells: MelodyCell[] = [];
  for (const note of notes) {
    const start = Math.round(note.startBeat * 2);
    const length = Math.max(1, Math.round(note.durationBeats * 2));
    for (let offset = 0; offset < length; offset += 1) {
      cells.push({ midi: note.midi, eighth: start + offset });
    }
  }
  return cells;
}
