import { Midi } from '@tonejs/midi';
import type { Project, ScoreTrack } from './types';
import { KEY_SIGNATURE_NAMES } from './theory';
import { buildScore } from './score';

const TRACKS: { id: ScoreTrack | 'drums'; name: string; channel: number; program: number }[] = [
  { id: 'guitar', name: 'Fingerpicked Guitar', channel: 0, program: 25 },
  { id: 'bass', name: 'Warm Bass', channel: 1, program: 33 },
  { id: 'pad', name: 'Dreamy Pad', channel: 2, program: 89 },
  { id: 'lead', name: 'Lead Melody', channel: 3, program: 4 },
  { id: 'drums', name: 'Soft Drums', channel: 9, program: 0 },
];

function isDrum(track: ScoreTrack): boolean {
  return track === 'kick' || track === 'tom' || track === 'brush';
}

/** Multi-track Standard MIDI file for the current arrangement. */
export function projectToMidi(project: Project): Uint8Array {
  const midi = new Midi();
  midi.header.setTempo(project.bpm);
  midi.header.timeSignatures = [{ ticks: 0, timeSignature: [3, 4], measures: 0 }];
  midi.header.keySignatures = [{ ticks: 0, key: KEY_SIGNATURE_NAMES[project.key], scale: 'major' }];
  midi.header.update();
  midi.header.name = project.name;
  midi.name = project.name;

  const secondsPerBeat = 60 / project.bpm;
  const score = buildScore(project, 1);
  const tracks = new Map<string, ReturnType<Midi['addTrack']>>();
  for (const spec of TRACKS) {
    const track = midi.addTrack();
    track.name = spec.name;
    track.channel = spec.channel;
    track.instrument.number = spec.program;
    tracks.set(spec.id, track);
  }

  for (const note of score) {
    const lane = isDrum(note.track) ? 'drums' : note.track;
    const track = tracks.get(lane);
    if (!track) continue;
    track.addNote({
      midi: note.midi,
      time: note.timeBeats * secondsPerBeat,
      duration: Math.max(0.05, note.durationBeats * secondsPerBeat),
      velocity: note.velocity,
    });
  }

  return midi.toArray();
}
