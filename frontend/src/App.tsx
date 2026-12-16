import { useEffect } from 'react';
import { AnimatePresence } from 'motion/react';
import { CommandScene } from './scene/CommandScene';
import { TopBar } from './components/TopBar';
import { ApprovalBanner } from './components/ApprovalBanner';
import { BuildModeDrawer } from './components/BuildModeDrawer';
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
import { LiveBrowserModal } from './components/LiveBrowserModal';
import { DecisionStageModal } from './components/DecisionStageModal';
import { MissionHomeModal } from './components/MissionHomeModal';
import { StartupSplash } from './components/StartupSplash';
import { NewProjectWizardModal } from './components/NewProjectWizardModal';
import { ContextHandoffModal } from './components/ContextHandoffModal';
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
      else if ((e.key === 'r' || e.key === 'R') && store.placementMode) {
        commandActions.rotateBuildSelection();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [store.placementMode]);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#06090f]">
      <CommandScene />
      <TopBar />
      <ApprovalBanner />

      {store.viewMode === '3d' && (
        <>
          {!store.placementMode && <CrewRail />}
          <BuildModeDrawer />
          <InspectorDrawer />
          <QuickStartBar />
        </>
      )}

      <AnimatePresence>
        {store.viewMode === 'graph' && <ExecutionGraphView />}
      </AnimatePresence>

      <CommandBar />
      <StartupSplash />
      <DecisionStageModal />
      <MissionHomeModal />
      <NewProjectWizardModal />
      <ContextHandoffModal />
      <ProviderModal />
      <ErpWorkflowsModal />
      <CrewBuilderModal />
      <ConnectorsChannelsModal />
      <SchedulesModal />
      <OutboxModal />
      <LiveBrowserModal />
    </div>
  );
}
