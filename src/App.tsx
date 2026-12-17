import { useEffect, useState } from 'react';
import { engine } from './audio/engine';
import { ProjectProvider, useStore } from './state/store';
import { ArrangeScreen } from './ui/ArrangeScreen';
import { ExportScreen } from './ui/ExportScreen';
import { Header } from './ui/Header';
import { MelodyScreen } from './ui/MelodyScreen';
import { RhythmScreen } from './ui/RhythmScreen';
import { TabBar } from './ui/TabBar';

export default function App() {
  return (
    <ProjectProvider>
      <Shell />
    </ProjectProvider>
  );
}

function Shell() {
  const store = useStore();
  const [playing, setPlaying] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const unlock = () => {
      void engine.unlock().then(() => setUnlocked(true));
    };
    window.addEventListener('pointerdown', unlock);
    return () => window.removeEventListener('pointerdown', unlock);
  }, []);

  useEffect(() => {
    engine.setBpm(store.project.bpm);
  }, [store.project.bpm]);

  useEffect(() => {
    engine.setMixer(store.project.mixer);
  }, [store.project.mixer]);

  useEffect(() => {
    if (!playing) return undefined;
    let frame = 0;
    const tick = () => {
      setSeconds(engine.seconds());
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [playing]);

  async function togglePlay() {
    if (playing) {
      engine.stop();
      setPlaying(false);
      setSeconds(0);
      return;
    }
    setPlaying(true);
    setSeconds(0);
    try {
      await engine.play(store.project, () => {
        setPlaying(false);
        setSeconds(0);
      });
      setUnlocked(true);
    } catch (error) {
      setPlaying(false);
      store.flash(error instanceof Error ? error.message : '오디오를 시작하지 못했습니다.');
    }
  }

  return (
    <div className="flex h-dvh flex-col bg-gradient-to-b from-night-900 to-night-950 text-moon-100">
      <Header playing={playing} unlocked={unlocked} seconds={seconds} onToggle={() => void togglePlay()} />
      <main className="min-h-0 flex-1 overflow-hidden">
        {store.tab === 'arrange' && <ArrangeScreen />}
        {store.tab === 'melody' && <MelodyScreen />}
        {store.tab === 'rhythm' && <RhythmScreen />}
        {store.tab === 'export' && <ExportScreen />}
      </main>
      <TabBar tab={store.tab} onChange={store.setTab} />
      {store.toast && (
        <div className="pointer-events-none fixed inset-x-0 bottom-24 z-40 flex justify-center px-4">
          <p className="max-w-sm rounded-full bg-night-700/95 px-4 py-2 text-center text-sm text-amber-100 shadow-glow">
            {store.toast}
          </p>
        </div>
      )}
    </div>
  );
}
