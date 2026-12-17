import * as Tone from 'tone';
import { buildScore } from '../music/score';
import type { Mixer, Project, ScoreNote, TrackId } from '../music/types';
import { songLengthBeats } from '../music/theory';

const TRACKS: TrackId[] = ['guitar', 'bass', 'drums', 'pad', 'lead'];

interface Disposable {
  dispose: () => void;
}

interface Rig {
  nodes: Disposable[];
  guitar: Tone.PolySynth;
  bass: Tone.MonoSynth;
  kick: Tone.MembraneSynth;
  tom: Tone.MembraneSynth;
  brush: Tone.NoiseSynth;
  pad: Tone.PolySynth;
  lead: Tone.Synth;
  gains: Record<TrackId, Tone.Gain>;
  pans: Record<TrackId, Tone.Panner>;
  wet: Tone.Gain;
  widener: Tone.StereoWidener;
}

export interface ArmedProject {
  rig: Rig;
  release: () => void;
  dispose: () => void;
}

function makeImpulse(): AudioBuffer {
  const raw = Tone.getContext().rawContext;
  const seconds = 3.4;
  const length = Math.floor(raw.sampleRate * seconds);
  const buffer = raw.createBuffer(2, length, raw.sampleRate);
  for (let channel = 0; channel < 2; channel += 1) {
    const data = buffer.getChannelData(channel);
    for (let index = 0; index < length; index += 1) {
      const t = index / length;
      const env = (1 - t) ** 2.6;
      const early = t < 0.015 ? t / 0.015 : 1;
      data[index] = (Math.random() * 2 - 1) * env * early;
    }
  }
  return buffer;
}

function audible(mixer: Mixer, track: TrackId): number {
  const anySolo = TRACKS.some((id) => mixer[id].solo);
  const channel = mixer[track];
  if (channel.mute) return 0;
  if (anySolo && !channel.solo) return 0;
  return channel.volume;
}

export function applyMixer(rig: Rig, mixer: Mixer): void {
  for (const track of TRACKS) {
    rig.gains[track].gain.value = audible(mixer, track);
    rig.pans[track].pan.value = mixer[track].pan;
  }
  rig.wet.gain.value = mixer.reverb * 0.85;
  rig.widener.width.value = mixer.width;
}

function keep<T extends Disposable>(nodes: Disposable[], node: T): T {
  nodes.push(node);
  return node;
}

export async function armProject(project: Project): Promise<ArmedProject> {
  const transport = Tone.getTransport();
  transport.stop();
  transport.cancel(0);
  transport.bpm.value = project.bpm;
  transport.timeSignature = [3, 4];
  transport.position = 0;

  const nodes: Disposable[] = [];
  const guitar = keep(
    nodes,
    new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.004, decay: 0.32, sustain: 0.07, release: 0.42 },
    }),
  );
  guitar.maxPolyphony = 12;
  const guitarFilter = keep(nodes, new Tone.Filter(1900, 'lowpass'));
  const bass = keep(
    nodes,
    new Tone.MonoSynth({
      oscillator: { type: 'sine' },
      envelope: { attack: 0.02, decay: 0.18, sustain: 0.62, release: 0.28 },
      filterEnvelope: {
        attack: 0.02,
        decay: 0.18,
        sustain: 0.35,
        release: 0.2,
        baseFrequency: 80,
        octaves: 2.4,
      },
    }),
  );
  const kick = keep(
    nodes,
    new Tone.MembraneSynth({
      pitchDecay: 0.045,
      octaves: 4.5,
      envelope: { attack: 0.001, decay: 0.22, sustain: 0, release: 0.08 },
    }),
  );
  const tom = keep(
    nodes,
    new Tone.MembraneSynth({
      pitchDecay: 0.08,
      octaves: 3,
      envelope: { attack: 0.001, decay: 0.32, sustain: 0, release: 0.1 },
    }),
  );
  const brush = keep(
    nodes,
    new Tone.NoiseSynth({
      noise: { type: 'pink' },
      envelope: { attack: 0.002, decay: 0.06, sustain: 0, release: 0.03 },
    }),
  );
  const brushFilter = keep(nodes, new Tone.Filter(1800, 'highpass'));
  const pad = keep(
    nodes,
    new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'sine' },
      envelope: { attack: 0.45, decay: 0.4, sustain: 0.72, release: 1.8 },
    }),
  );
  pad.maxPolyphony = 8;
  const chorus = keep(nodes, new Tone.Chorus({ frequency: 0.35, delayTime: 4.5, depth: 0.35, wet: 0.4 }).start());
  const lead = keep(
    nodes,
    new Tone.Synth({
      oscillator: { type: 'sine' },
      envelope: { attack: 0.03, decay: 0.18, sustain: 0.45, release: 0.45 },
    }),
  );

  const gains = {
    guitar: keep(nodes, new Tone.Gain(0)),
    bass: keep(nodes, new Tone.Gain(0)),
    drums: keep(nodes, new Tone.Gain(0)),
    pad: keep(nodes, new Tone.Gain(0)),
    lead: keep(nodes, new Tone.Gain(0)),
  };
  const pans = {
    guitar: keep(nodes, new Tone.Panner(0)),
    bass: keep(nodes, new Tone.Panner(0)),
    drums: keep(nodes, new Tone.Panner(0)),
    pad: keep(nodes, new Tone.Panner(0)),
    lead: keep(nodes, new Tone.Panner(0)),
  };
  const bus = keep(nodes, new Tone.Gain(0.92));
  const dry = keep(nodes, new Tone.Gain(1));
  const wet = keep(nodes, new Tone.Gain(0));
  const convolver = keep(nodes, new Tone.Convolver(makeImpulse()));
  const widener = keep(nodes, new Tone.StereoWidener(project.mixer.width));
  const limiter = keep(nodes, new Tone.Limiter(-1.5));

  guitar.connect(guitarFilter);
  guitarFilter.connect(gains.guitar);
  bass.connect(gains.bass);
  kick.connect(gains.drums);
  tom.connect(gains.drums);
  brush.connect(brushFilter);
  brushFilter.connect(gains.drums);
  pad.connect(chorus);
  chorus.connect(gains.pad);
  lead.connect(gains.lead);
  for (const track of TRACKS) {
    gains[track].connect(pans[track]);
    pans[track].connect(bus);
  }
  bus.connect(dry);
  bus.connect(convolver);
  convolver.connect(wet);
  dry.connect(widener);
  wet.connect(widener);
  widener.connect(limiter);
  limiter.toDestination();

  const rig: Rig = { nodes, guitar, bass, kick, tom, brush, pad, lead, gains, pans, wet, widener };
  applyMixer(rig, project.mixer);

  const ppq = transport.PPQ;
  for (const note of buildScore(project, 1)) {
    const ticks = Math.max(0, Math.round(note.timeBeats * ppq));
    transport.schedule((time) => {
      const seconds = Math.max(0.05, note.durationBeats * (60 / Math.max(1, transport.bpm.value)));
      trigger(rig, note, time, seconds);
    }, `${ticks}i`);
  }

  return {
    rig,
    release() {
      rig.guitar.releaseAll();
      rig.pad.releaseAll();
      rig.lead.triggerRelease();
      rig.bass.triggerRelease();
    },
    dispose() {
      rig.nodes.forEach((node) => node.dispose());
    },
  };
}

function trigger(rig: Rig, note: ScoreNote, time: number, seconds: number): void {
  const pitch = Tone.Frequency(note.midi, 'midi').toNote();
  switch (note.track) {
    case 'guitar':
      rig.guitar.triggerAttackRelease(pitch, seconds, time, note.velocity);
      break;
    case 'bass':
      rig.bass.triggerAttackRelease(pitch, seconds, time, note.velocity);
      break;
    case 'pad':
      rig.pad.triggerAttackRelease(pitch, seconds, time, note.velocity);
      break;
    case 'lead':
      rig.lead.triggerAttackRelease(pitch, seconds, time, note.velocity);
      break;
    case 'kick':
      rig.kick.triggerAttackRelease('C1', Math.min(seconds, 0.28), time, note.velocity);
      break;
    case 'tom':
      rig.tom.triggerAttackRelease('G1', Math.min(seconds, 0.36), time, note.velocity);
      break;
    case 'brush':
      rig.brush.triggerAttackRelease(Math.min(seconds, 0.08), time, note.velocity);
      break;
    default:
      break;
  }
}

class SummerEngine {
  private armed: ArmedProject | null = null;
  private previewSynth: Tone.Synth | null = null;
  private generation = 0;
  private unlocked = false;

  async unlock(): Promise<void> {
    await Tone.start();
    this.unlocked = true;
    if (!this.previewSynth) {
      this.previewSynth = new Tone.Synth({
        oscillator: { type: 'sine' },
        envelope: { attack: 0.008, decay: 0.16, sustain: 0.12, release: 0.22 },
      }).toDestination();
      this.previewSynth.volume.value = -10;
    }
  }

  async play(project: Project, onEnded: () => void): Promise<void> {
    await this.unlock();
    this.stop();
    const generation = ++this.generation;
    const armed = await armProject(project);
    if (generation !== this.generation) {
      armed.release();
      armed.dispose();
      return;
    }
    this.armed = armed;
    const transport = Tone.getTransport();
    const endTicks = Math.max(1, Math.round(songLengthBeats(project.sections) * transport.PPQ));
    transport.scheduleOnce(() => {
      if (generation !== this.generation) return;
      this.stop();
      onEnded();
    }, `${endTicks}i`);
    transport.start();
  }

  stop(): void {
    this.generation += 1;
    if (!this.unlocked) return;
    const transport = Tone.getTransport();
    if (transport.state === 'started') transport.stop();
    transport.cancel(0);
    if (!this.armed) return;
    this.armed.release();
    this.armed.dispose();
    this.armed = null;
  }

  async preview(midi: number): Promise<void> {
    await this.unlock();
    this.previewSynth?.triggerAttackRelease(Tone.Frequency(midi, 'midi').toNote(), '8n', undefined, 0.5);
  }

  setBpm(bpm: number): void {
    if (!this.unlocked) return;
    Tone.getTransport().bpm.value = bpm;
  }

  setMixer(mixer: Mixer): void {
    if (this.armed) applyMixer(this.armed.rig, mixer);
  }

  seconds(): number {
    if (!this.unlocked) return 0;
    return Tone.getTransport().seconds;
  }
}

export const engine = new SummerEngine();
