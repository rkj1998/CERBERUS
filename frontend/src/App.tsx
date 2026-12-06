import { useEffect } from 'react';
import { CommandScene } from './scene/CommandScene';
import { TopBar } from './components/TopBar';
import { CrewRail } from './components/CrewRail';
import { InspectorDrawer } from './components/InspectorDrawer';
import { CommandBar } from './components/CommandBar';
import { commandActions, startCommandStore, stopCommandStore } from './store/commandStore';

export function App() {
  useEffect(() => {
    startCommandStore();
    return () => stopCommandStore();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === '1') commandActions.setCameraPreset('overview');
      else if (e.key === '2') commandActions.setCameraPreset('focus');
      else if (e.key === '3') commandActions.setCameraPreset('topdown');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#07090d]">
      <CommandScene />
      <TopBar />
      <CrewRail />
      <InspectorDrawer />
      <CommandBar />
    </div>
  );
}
