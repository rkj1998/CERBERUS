import { useEffect } from 'react';
import { AnimatePresence } from 'motion/react';
import { CommandScene } from './scene/CommandScene';
import { TopBar } from './components/TopBar';
import { ApprovalBanner } from './components/ApprovalBanner';
import { CrewRail } from './components/CrewRail';
import { InspectorDrawer } from './components/InspectorDrawer';
import { CommandBar } from './components/CommandBar';
import { QuickStartBar } from './components/QuickStartBar';
import { ProviderModal } from './components/ProviderModal';
import { ErpWorkflowsModal } from './components/ErpWorkflowsModal';
import { CrewBuilderModal } from './components/CrewBuilderModal';
import { ConnectorsChannelsModal } from './components/ConnectorsChannelsModal';
import { SchedulesModal } from './components/SchedulesModal';
import { OutboxModal } from './components/OutboxModal';
import { ExecutionGraphView } from './components/ExecutionGraphView';
import {
  commandActions,
  startCommandStore,
  stopCommandStore,
  useCommandStore,
} from './store/commandStore';

export function App() {
  const store = useCommandStore();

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
    <div className="relative h-screen w-screen overflow-hidden bg-[#06090f]">
      <CommandScene />
      <TopBar />
      <ApprovalBanner />

      {store.viewMode === '3d' && (
        <>
          <CrewRail />
          <InspectorDrawer />
          <QuickStartBar />
        </>
      )}

      <AnimatePresence>
        {store.viewMode === 'graph' && <ExecutionGraphView />}
      </AnimatePresence>

      <CommandBar />
      <ProviderModal />
      <ErpWorkflowsModal />
      <CrewBuilderModal />
      <ConnectorsChannelsModal />
      <SchedulesModal />
      <OutboxModal />
    </div>
  );
}
