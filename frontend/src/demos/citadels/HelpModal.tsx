import { ExternalLink as ExternalLinkIcon } from 'lucide-react';
import { CommandGroupList } from '../../components/demo/CommandGroupList';
import { Modal } from '../../components/demo/Modal';
import { ExternalLink } from '../../components/ui/links';
import { COMMAND_GROUPS, RULES_LINKS } from './commands';

/** CLI command reference plus links to the official game rules. */
export function HelpModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal
      title="Citadels CLI Reference & Rules"
      description="Commands are case-insensitive unless otherwise noted. Press Enter after each input."
      size="lg"
      onClose={onClose}
    >
      <div className="space-y-5">
        <CommandGroupList groups={COMMAND_GROUPS} />

        <div>
          <h3 className="eyebrow mb-2">Game Rules & Documentation</h3>
          <div className="flex flex-col gap-2">
            {RULES_LINKS.map((link) => (
              <ExternalLink
                key={link.href}
                href={link.href}
                className="inline-flex items-center justify-between rounded-xl border border-border bg-bg/50 px-3.5 py-2.5 text-sm font-medium text-text hover:border-border-hover hover:bg-surface-hover transition-colors"
              >
                <span>{link.label}</span>
                <ExternalLinkIcon className="h-4 w-4 text-text-tertiary" />
              </ExternalLink>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
