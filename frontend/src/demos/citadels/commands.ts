import type { CommandGroup } from '../../components/demo/CommandGroupList';

export const COMMAND_GROUPS: CommandGroup[] = [
  {
    title: 'Setup & Turn Flow',
    items: [
      { cmd: '4 .. 7', desc: 'Choose total player count when prompted at startup' },
      { cmd: 't', desc: 'Advance to the next character / AI turn step' },
      { cmd: 'end', desc: 'Finish your turn' },
      { cmd: 'help', desc: 'Print in-game command summary' },
      { cmd: 'cls', desc: 'Scroll/clear terminal output' },
      { cmd: 'debug', desc: 'Toggle visibility of AI hands' },
      { cmd: 'quit / exit', desc: 'Leave the current game session' },
    ],
  },
  {
    title: 'Character Draft & Turn Actions',
    items: [
      {
        cmd: '<Character>',
        desc: 'Draft by name: Assassin, Thief, Magician, King, Bishop, Merchant, Architect, Warlord',
      },
      { cmd: '0 or 2..8', desc: 'Choose Assassin (2–8) or Thief (3–8) target; enter 0 to skip' },
      { cmd: 'golds | cards', desc: 'Collect 2 gold or draw 2 cards (3 with Observatory)' },
      { cmd: 'collect card <n>', desc: 'Keep the n-th drawn district card (1-based index)' },
      { cmd: 'build <n>', desc: 'Build the n-th card in your hand (1-based index)' },
      { cmd: 'action', desc: 'Show character ability syntax for the active character' },
      { cmd: 'action swap <p>', desc: 'Magician: swap hand with player <p>' },
      { cmd: 'action redraw <id1,id2,...>', desc: 'Magician: discard comma-separated hand indices and redraw' },
      { cmd: 'action destroy <p> <id>', desc: 'Warlord: destroy district <id> in player <p>\'s city' },
      {
        cmd: 'card <purple_card> [params]',
        desc: 'Activate a built purple district (replace spaces with _; pass ? or help for syntax)',
      },
    ],
  },
  {
    title: 'Inspection & Save / Load',
    items: [
      { cmd: 'hand', desc: 'Show your gold and numbered district cards in hand' },
      { cmd: 'gold', desc: 'Show your current gold count' },
      { cmd: 'citadel [p]', desc: 'List built districts for player p (or yourself if omitted)' },
      { cmd: 'all', desc: 'Summarize hand size, gold, and built cities for all players' },
      { cmd: 'info <card>', desc: 'Display a character or district card\'s ability' },
      { cmd: 'save <file>', desc: 'Export full game state to <file>.json in the sandbox' },
      { cmd: 'load <file>', desc: 'Restore game state from <file>.json in the sandbox' },
    ],
  },
];

export const RULES_LINKS = [
  {
    label: 'Project README: Commands, Output & Errors',
    href: 'https://github.com/HenryShaoR/INFO1113Assignment2#readme',
  },
  {
    label: 'Citadels Game Rules Overview (Wikipedia)',
    href: 'https://en.wikipedia.org/wiki/Citadels_(card_game)',
  },
  {
    label: 'Citadels on BoardGameGeek',
    href: 'https://boardgamegeek.com/boardgame/478/citadels',
  },
];
