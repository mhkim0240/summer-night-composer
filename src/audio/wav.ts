import * as Tone from 'tone';
import { engine, armProject, type ArmedProject } from './engine';
import type { Project } from '../music/types';
import { songLengthBeats } from '../music/theory';

function writeString(view: DataView, offset: number, value: string): void {
  for (let index = 0; index < value.length; index += 1) {
    view.setUint8(offset + index, value.charCodeAt(index));
  }
}

export function audioBufferToWav(buffer: AudioBuffer): Blob {
  const channels = buffer.numberOfChannels;
  const rate = buffer.sampleRate;
  const bytesPerSample = 2;
  const blockAlign = channels * bytesPerSample;
  const dataSize = buffer.length * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);
  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(view, 8, 'WAVE');
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeString(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  const data = Array.from({ length: channels }, (_, channel) => buffer.getChannelData(channel));
  let offset = 44;
  for (let index = 0; index < buffer.length; index += 1) {
    for (let channel = 0; channel < channels; channel += 1) {
      const sample = Math.max(-1, Math.min(1, data[channel][index]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

/** Offline bounce of the full arrangement, including the reverb tail. */
export async function renderProjectWav(project: Project): Promise<Blob> {
  engine.stop();
  const duration = songLengthBeats(project.sections) * (60 / project.bpm) + 3.6;
  const holder: { armed: ArmedProject | null } = { armed: null };
  const rendered = await Tone.Offline(async () => {
    holder.armed = await armProject(project);
    Tone.getTransport().start(0);
  }, duration, 2);
  holder.armed?.dispose();
  const buffer = rendered.get();
  if (!buffer) throw new Error('WAV 렌더가 비어 있습니다.');
  return audioBufferToWav(buffer);
}
