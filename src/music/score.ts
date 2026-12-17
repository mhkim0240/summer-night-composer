import type { ChordBlock, GuitarPattern, Project, ScoreNote, Section } from './types';
import { BEATS_PER_BAR, DRUM_STEPS } from './types';
import {
  CHORD_INTERVALS,
  midiNear,
  mulberry32,
  nextChordRoot,
  sectionBeats,
  walkingPitchClasses,
} from './theory';

const ARPEGGIO = [
  { eighth: 0, tone: 0, velocity: 0.74 },
  { eighth: 1, tone: 2, velocity: 0.46 },
  { eighth: 2, tone: 1, velocity: 0.56 },
  { eighth: 3, tone: 3, velocity: 0.4 },
  { eighth: 4, tone: 1, velocity: 0.42 },
  { eighth: 5, tone: 2, velocity: 0.36 },
];

const LULLABY = [
  { eighth: 0, tone: 0, velocity: 0.62 },
  { eighth: 2, tone: 1, velocity: 0.44 },
  { eighth: 3, tone: 3, velocity: 0.36 },
  { eighth: 5, tone: 2, velocity: 0.34 },
];

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function guitarVoicing(chord: ChordBlock): number[] {
  const rootMidi = midiNear(chord.root, 52);
  const tones = CHORD_INTERVALS[chord.quality].map((interval) => rootMidi + interval);
  const octave = rootMidi + 12;
  if (!tones.includes(octave)) tones.push(octave);
  return tones.sort((a, b) => a - b);
}

function padVoicing(chord: ChordBlock): number[] {
  const rootMidi = midiNear(chord.root, 60);
  return CHORD_INTERVALS[chord.quality]
    .map((interval) => rootMidi + interval)
    .filter((midi) => midi >= 55 && midi <= 84);
}

function fadeAt(section: Section, beatInSection: number): number {
  if (section.kind !== 'outro') return 1;
  const total = sectionBeats(section);
  if (total <= 0) return 1;
  return clamp(1 - (beatInSection / total) * 0.9, 0.08, 1);
}

function grooveTime(
  timeBeats: number,
  swing: number,
  humanize: number,
  rng: () => number,
  amount: number,
): number {
  const eighths = timeBeats * 2;
  const nearest = Math.round(eighths);
  let time = timeBeats;
  if (Math.abs(eighths - nearest) < 0.08 && nearest % 2 === 1) {
    const beatStart = Math.floor(nearest / 2);
    const straight = beatStart + 0.5;
    const triplet = beatStart + 2 / 3;
    time = straight + (triplet - straight) * swing;
  }
  time += (rng() * 2 - 1) * 0.03 * humanize * amount;
  return Math.max(0, time);
}

function pushNote(
  notes: ScoreNote[],
  note: Omit<ScoreNote, 'timeBeats' | 'velocity'> & { timeBeats: number; velocity: number },
  swing: number,
  humanize: number,
  rng: () => number,
  humanizeAmount: number,
): void {
  if (note.durationBeats < 0.05 || note.velocity <= 0.01) return;
  const velocity = clamp(note.velocity * (1 + (rng() * 2 - 1) * 0.2 * humanize), 0.05, 1);
  notes.push({
    ...note,
    timeBeats: grooveTime(note.timeBeats, swing, humanize, rng, humanizeAmount),
    velocity,
  });
}

function emitGuitar(
  notes: ScoreNote[],
  chord: ChordBlock,
  barBeat: number,
  pattern: GuitarPattern,
  fade: number,
  swing: number,
  humanize: number,
  rng: () => number,
): void {
  const voicing = guitarVoicing(chord);
  if (pattern === 'strum') {
    const rolls = [
      { start: 0, count: Math.min(4, voicing.length), velocity: 0.58 },
      { start: 2, count: Math.min(3, voicing.length), velocity: 0.36 },
    ];
    for (const roll of rolls) {
      for (let index = 0; index < roll.count; index += 1) {
        const midi = voicing[Math.min(voicing.length - 1, index + (roll.start === 2 ? 1 : 0))];
        pushNote(
          notes,
          {
            track: 'guitar',
            midi,
            timeBeats: barBeat + roll.start + index * 0.045,
            durationBeats: 0.7,
            velocity: roll.velocity * fade,
          },
          swing,
          humanize,
          rng,
          0.7,
        );
      }
    }
    return;
  }

  const steps = pattern === 'lullaby' ? LULLABY : ARPEGGIO;
  for (const step of steps) {
    const midi = voicing[step.tone % voicing.length] + 12 * Math.floor(step.tone / voicing.length);
    pushNote(
      notes,
      {
        track: 'guitar',
        midi,
        timeBeats: barBeat + step.eighth / 2,
        durationBeats: pattern === 'lullaby' ? 1.1 : 0.7,
        velocity: step.velocity * fade,
      },
      swing,
      humanize,
      rng,
      0.85,
    );
  }
}

export function buildScore(project: Project, seed = 1): ScoreNote[] {
  const notes: ScoreNote[] = [];
  const rng = mulberry32(seed);
  const { swing, humanize } = project.mixer;
  let sectionStart = 0;

  project.sections.forEach((section, sectionIndex) => {
    const length = sectionBeats(section);
    const following = project.sections[sectionIndex + 1];
    let chordStart = sectionStart;

    section.chords.forEach((chord, chordIndex) => {
      for (let bar = 0; bar < chord.bars; bar += 1) {
        const barBeat = chordStart + bar * BEATS_PER_BAR;
        const beatInSection = barBeat - sectionStart;
        const fade = fadeAt(section, beatInSection);
        if (section.playGuitar) {
          emitGuitar(notes, chord, barBeat, section.guitarPattern, fade, swing, humanize, rng);
        }
      }

      if (section.playPad) {
        const fade = fadeAt(section, chordStart - sectionStart);
        for (const midi of padVoicing(chord)) {
          pushNote(
            notes,
            {
              track: 'pad',
              midi,
              timeBeats: chordStart,
              durationBeats: chord.bars * BEATS_PER_BAR,
              velocity: 0.24 * fade,
            },
            swing,
            humanize,
            rng,
            0.25,
          );
        }
      }

      if (section.playBass && section.bassMode === 'root') {
        const bassPc = chord.slashBass ?? chord.root;
        const midi = midiNear(bassPc, 40);
        for (let bar = 0; bar < chord.bars; bar += 1) {
          pushNote(
            notes,
            {
              track: 'bass',
              midi,
              timeBeats: chordStart + bar * BEATS_PER_BAR,
              durationBeats: 2.7,
              velocity: 0.66,
            },
            swing,
            humanize,
            rng,
            0.4,
          );
        }
      }

      if (section.playBass && section.bassMode === 'walking') {
        const startPc = chord.slashBass ?? chord.root;
        const next = nextChordRoot(section, chordIndex, following);
        const walk = walkingPitchClasses(startPc, next, chord.bars, project.key);
        walk.forEach((pitchClass, bar) => {
          pushNote(
            notes,
            {
              track: 'bass',
              midi: midiNear(pitchClass, 40),
              timeBeats: chordStart + bar * BEATS_PER_BAR,
              durationBeats: 2.65,
              velocity: 0.68,
            },
            swing,
            humanize,
            rng,
            0.45,
          );
        });
      }

      chordStart += chord.bars * BEATS_PER_BAR;
    });

    if (section.playBass && section.bassMode === 'pedal') {
      const tonic = midiNear(project.key, 40);
      const fifth = tonic + 7;
      const bars = length / BEATS_PER_BAR;
      for (let bar = 0; bar < bars; bar += 1) {
        const barBeat = sectionStart + bar * BEATS_PER_BAR;
        for (const [offset, midi, velocity] of [
          [0, tonic, 0.7],
          [1, fifth, 0.48],
          [2, tonic, 0.58],
        ] as const) {
          pushNote(
            notes,
            {
              track: 'bass',
              midi,
              timeBeats: barBeat + offset,
              durationBeats: 0.9,
              velocity,
            },
            swing,
            humanize,
            rng,
            0.35,
          );
        }
      }
    }

    if (section.playDrums) {
      const bars = length / BEATS_PER_BAR;
      for (let bar = 0; bar < bars; bar += 1) {
        const absoluteBar = Math.round((sectionStart / BEATS_PER_BAR) + bar);
        for (let step = 0; step < 6; step += 1) {
          const index = (absoluteBar % 2) * 6 + step;
          const timeBeats = sectionStart + bar * BEATS_PER_BAR + step / 2;
          if (project.drums.kick[index % DRUM_STEPS]) {
            pushNote(notes, { track: 'kick', midi: 36, timeBeats, durationBeats: 0.25, velocity: 0.62 }, swing, humanize, rng, 0.3);
          }
          if (project.drums.tom[index % DRUM_STEPS]) {
            pushNote(notes, { track: 'tom', midi: 45, timeBeats, durationBeats: 0.3, velocity: 0.46 }, swing, humanize, rng, 0.3);
          }
          if (project.drums.brush[index % DRUM_STEPS]) {
            pushNote(notes, { track: 'brush', midi: 37, timeBeats, durationBeats: 0.12, velocity: 0.32 }, swing, humanize, rng, 0.35);
          }
        }
      }
    }

    for (const note of project.melody) {
      if (note.sectionId !== section.id) continue;
      if (note.startBeat < 0 || note.startBeat >= length) continue;
      pushNote(
        notes,
        {
          track: 'lead',
          midi: note.midi,
          timeBeats: sectionStart + note.startBeat,
          durationBeats: Math.min(note.durationBeats, length - note.startBeat),
          velocity: 0.62 * fadeAt(section, note.startBeat),
        },
        swing,
        humanize,
        rng,
        0.8,
      );
    }

    sectionStart += length;
  });

  return notes.sort((a, b) => a.timeBeats - b.timeBeats);
}
