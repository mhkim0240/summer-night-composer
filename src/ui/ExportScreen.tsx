import { useRef, useState } from 'react';
import { renderProjectWav } from '../audio/wav';
import { projectToMidi } from '../music/midi';
import { projectFromJson, projectToJson } from '../music/sanitize';
import { deliverFile, fileSlug } from '../persistence/files';
import { useStore } from '../state/store';

export function ExportScreen() {
  const store = useStore();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<'wav' | null>(null);

  const slug = fileSlug(store.project.name);

  async function exportMidi() {
    try {
      const bytes = projectToMidi(store.project);
      const copy = new ArrayBuffer(bytes.byteLength);
      new Uint8Array(copy).set(bytes);
      const blob = new Blob([copy], { type: 'audio/midi' });
      await deliverFile(`${slug}.mid`, blob, `${store.project.name} MIDI`);
      store.flash('MIDI 파일을 내보냈습니다.');
    } catch (error) {
      store.flash(error instanceof Error ? error.message : 'MIDI 내보내기에 실패했습니다.');
    }
  }

  async function exportWav() {
    setBusy('wav');
    store.flash('WAV를 그리는 중입니다. 곡 길이만큼 걸릴 수 있습니다.');
    try {
      const blob = await renderProjectWav(store.project);
      await deliverFile(`${slug}.wav`, blob, `${store.project.name} WAV`);
      store.flash('WAV 파일을 내보냈습니다.');
    } catch (error) {
      store.flash(error instanceof Error ? error.message : 'WAV 내보내기에 실패했습니다.');
    } finally {
      setBusy(null);
    }
  }

  async function saveJson() {
    const blob = new Blob([projectToJson(store.project)], { type: 'application/json' });
    await deliverFile(`${slug}.json`, blob, store.project.name);
    store.flash('프로젝트 JSON을 저장했습니다.');
  }

  return (
    <div className="h-full space-y-4 overflow-y-auto px-3 py-3">
      <label className="block">
        <span className="text-xs text-moon-300">프로젝트 이름</span>
        <input
          value={store.project.name}
          onChange={(event) => store.setName(event.target.value)}
          className="mt-1 h-12 w-full rounded-xl border border-white/10 bg-night-800 px-3 text-base text-moon-100 outline-none"
        />
      </label>

      <p className="text-sm leading-relaxed text-moon-300">
        {store.project.key === 4 && store.project.bpm === 117
          ? '여름밤 3/4 프리셋은 E Major, 117 BPM, 3/4입니다. 아웃트로에서는 드럼과 베이스가 빠지고, 핑거피킹 기타와 웜 패드가 서서히 잦아듭니다.'
          : '조와 템포를 바꾼 상태입니다. 프리셋으로 돌아가면 여름밤 3/4가 다시 열립니다.'}
      </p>
      <p className="text-xs text-moon-400">
        {store.savedAt ? `자동 저장됨 · ${new Date(store.savedAt).toLocaleTimeString()}` : '자동 저장 대기'}
      </p>

      <div className="grid gap-2">
        <button type="button" className="export" onClick={() => void exportMidi()} disabled={busy !== null}>
          MIDI 내보내기
          <span>.mid</span>
        </button>
        <button type="button" className="export" onClick={() => void exportWav()} disabled={busy !== null}>
          {busy === 'wav' ? 'WAV 그리는 중…' : 'WAV 내보내기'}
          <span>.wav</span>
        </button>
        <button type="button" className="export" onClick={() => void saveJson()} disabled={busy !== null}>
          프로젝트 저장
          <span>JSON</span>
        </button>
        <button type="button" className="export" onClick={() => inputRef.current?.click()} disabled={busy !== null}>
          프로젝트 불러오기
          <span>JSON</span>
        </button>
        <button
          type="button"
          className="export"
          disabled={busy !== null}
          onClick={() => {
            if (window.confirm('여름밤 3/4 프리셋으로 되돌릴까요?')) {
              store.resetPreset();
              store.flash('여름밤 3/4 프리셋을 불러왔습니다.');
            }
          }}
        >
          여름밤 3/4 프리셋
          <span>E · 117</span>
        </button>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (!file) return;
          void file.text().then((text) => {
            const loaded = projectFromJson(text);
            if (!loaded) {
              store.flash('JSON 프로젝트를 읽지 못했습니다.');
              return;
            }
            store.loadProject(loaded);
            store.flash('프로젝트를 불러왔습니다.');
          });
        }}
      />
      <p className="pb-4 text-xs leading-relaxed text-moon-400">
        Android에서는 파일 앱으로 공유되고, 브라우저에서는 다운로드됩니다. 작업은 이 기기의 localStorage에 자동 저장됩니다.
      </p>
    </div>
  );
}
