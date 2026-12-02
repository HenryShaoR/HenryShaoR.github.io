import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Film, HelpCircle, Loader2, Play, RefreshCw, Server, Terminal as TerminalIcon } from 'lucide-react';
import { DemoPage } from '../../components/demo/DemoPage';
import { TerminalEmptyState, TerminalErrorBar, TerminalWindow } from '../../components/demo/TerminalWindow';
import { Button, IconButton } from '../../components/ui/Button';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { DEFAULT_USERS_TXT } from './commands';
import { HelpModal, type ArgbColor } from './HelpModal';
import { MediaModal } from './MediaModal';
import { DEFAULT_POOL_SIZE } from './protocol';
import { ServerConfigModal } from './ServerConfigModal';
import { TabStrip } from './TabStrip';
import { TerminalPane } from './TerminalPane';
import { useComp2017Session } from './useComp2017Session';
import { useWorkspaceMedia } from './useWorkspaceMedia';

const PROJECT_PATH = '/projects/pointerpro-animate-service';

export function Comp2017Demo() {
  useDocumentTitle('PointerPro Animate Service Live Demo');
  const navigate = useNavigate();

  const session = useComp2017Session();
  const media = useWorkspaceMedia(session.sessionId);
  const { tabs, serverPid, startingServer } = session;

  // Modal state lives here so form inputs survive closing and reopening.
  const [serverModalOpen, setServerModalOpen] = useState(true);
  const [poolSizeInput, setPoolSizeInput] = useState(DEFAULT_POOL_SIZE);
  const [usersTxtInput, setUsersTxtInput] = useState(DEFAULT_USERS_TXT);
  const [mediaModalOpen, setMediaModalOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [color, setColor] = useState<ArgbColor>({ hex: '#ef4444', alpha: 255 });

  const handleStartServer = () => {
    if (!session.startServer(poolSizeInput, usersTxtInput)) return;
    media.resetVideos();
    setServerModalOpen(false);
  };

  const handleCancelServerModal = () => {
    if (tabs.length > 0) {
      setServerModalOpen(false);
    } else {
      navigate(PROJECT_PATH);
    }
  };

  const openMedia = () => {
    setMediaModalOpen(true);
    void media.refreshFiles();
  };

  return (
    <DemoPage
      backTo={PROJECT_PATH}
      backLabel="Back to PointerPro Animate Service"
      icon={TerminalIcon}
      title="PointerPro Animate Service — Live Demo"
      subtitle="C11 · POSIX Signals & Named FIFOs · Thread Pool · FFmpeg MP4"
      actions={
        <>
          <IconButton label="Videos & Sprites" disabled={!session.sessionId || serverPid === null} onClick={openMedia}>
            <Film className="h-5 w-5" />
          </IconButton>
          <IconButton label="Server Config / Restart" onClick={() => setServerModalOpen(true)}>
            <RefreshCw className="h-5 w-5" />
          </IconButton>
          <IconButton label="RPC Commands & Help" onClick={() => setHelpOpen(true)}>
            <HelpCircle className="h-5 w-5" />
          </IconButton>
        </>
      }
    >
      <TerminalWindow
        header={
          <TabStrip
            tabs={tabs}
            activeTabId={session.activeTabId}
            canAddClient={serverPid !== null && !startingServer}
            onSelect={session.selectTab}
            onClose={session.closeClientTab}
            onAddClient={session.newClient}
          />
        }
        footer={session.wsError && <TerminalErrorBar>{session.wsError}</TerminalErrorBar>}
      >
        {tabs.length === 0 ? (
          <TerminalEmptyState>
            {startingServer ? (
              <>
                <Loader2 className="h-6 w-6 animate-spin text-emerald-400" />
                <p>Starting isolated C animation server &amp; Client 1...</p>
              </>
            ) : (
              <>
                <Server className="h-7 w-7 text-zinc-500" />
                <p>Configure thread pool size &amp; users.txt to start the server.</p>
                <Button variant="primary" size="sm" onClick={() => setServerModalOpen(true)}>
                  <Play className="h-3.5 w-3.5" />
                  Start Server
                </Button>
              </>
            )}
          </TerminalEmptyState>
        ) : (
          tabs.map((tab) => (
            <TerminalPane
              key={tab.tabId}
              tabId={tab.tabId}
              isActive={tab.tabId === session.activeTabId}
              isReadOnly={tab.kind === 'server' || !tab.alive}
              registerPane={session.registerPane}
              onInput={session.sendInput}
              onResize={session.sendResize}
            />
          ))
        )}
      </TerminalWindow>

      {serverModalOpen && (
        <ServerConfigModal
          isRestart={serverPid !== null}
          poolSize={poolSizeInput}
          usersTxt={usersTxtInput}
          canStart={session.wsConnected && !startingServer}
          starting={startingServer}
          onPoolSizeChange={setPoolSizeInput}
          onUsersTxtChange={setUsersTxtInput}
          onStart={handleStartServer}
          onCancel={handleCancelServerModal}
        />
      )}

      {mediaModalOpen && session.sessionId && (
        <MediaModal sessionId={session.sessionId} media={media} onClose={() => setMediaModalOpen(false)} />
      )}

      {helpOpen && <HelpModal color={color} onColorChange={setColor} onClose={() => setHelpOpen(false)} />}
    </DemoPage>
  );
}
