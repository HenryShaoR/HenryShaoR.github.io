import { useCallback, useState } from 'react';
import { HelpCircle, Save, Terminal as TerminalIcon } from 'lucide-react';
import { DemoPage } from '../../components/demo/DemoPage';
import { TerminalWindow } from '../../components/demo/TerminalWindow';
import { IconButton } from '../../components/ui/Button';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { HelpModal } from './HelpModal';
import { SavesModal } from './SavesModal';
import { useCitadelsSession } from './useCitadelsSession';

export function CitadelsDemo() {
  useDocumentTitle('Citadel Game — Interactive CLI Demo');

  const { terminalHostRef, saves, focusTerminal, clearNotice, requestSaveList, downloadSave, uploadSave } =
    useCitadelsSession();
  const [showHelp, setShowHelp] = useState(false);
  const [showSaves, setShowSaves] = useState(false);

  const openSaves = useCallback(() => {
    clearNotice();
    setShowSaves(true);
    requestSaveList();
  }, [clearNotice, requestSaveList]);

  const closeHelp = useCallback(() => {
    setShowHelp(false);
    focusTerminal();
  }, [focusTerminal]);

  const closeSaves = useCallback(() => {
    setShowSaves(false);
    focusTerminal();
  }, [focusTerminal]);

  return (
    <DemoPage
      backTo="/projects/citadel-game"
      backLabel="Back to Citadel Game"
      icon={TerminalIcon}
      title="Citadel Game — Interactive CLI Demo"
      subtitle="Java 17 · Ephemeral Docker Sandbox · xterm.js"
      actions={
        <>
          <IconButton label="Download / Upload Save Files" onClick={openSaves}>
            <Save className="h-5 w-5" />
          </IconButton>
          <IconButton label="Help" onClick={() => setShowHelp(true)}>
            <HelpCircle className="h-5 w-5" />
          </IconButton>
        </>
      }
    >
      <TerminalWindow title="interactive-pty — citadels.jar" hint="Click inside the terminal to type commands">
        <div className="min-h-0 flex-1 p-3">
          <div ref={terminalHostRef} className="h-full w-full" />
        </div>
      </TerminalWindow>

      {showSaves && (
        <SavesModal
          saves={saves}
          onClose={closeSaves}
          onRefresh={requestSaveList}
          onDownload={downloadSave}
          onUpload={(file) => void uploadSave(file)}
        />
      )}

      {showHelp && <HelpModal onClose={closeHelp} />}
    </DemoPage>
  );
}
