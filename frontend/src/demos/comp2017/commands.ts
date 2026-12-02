import type { CommandGroup } from '../../components/demo/CommandGroupList';

export const DEFAULT_USERS_TXT = `alice 100
bob 50
charlie 25
guest 0`;

export const COMMAND_GROUPS: CommandGroup[] = [
  {
    title: 'Session & Authentication',
    items: [
      { cmd: 'Login <username>', desc: 'Authenticate as a user defined in users.txt' },
      { cmd: 'Disconnect', desc: 'Gracefully disconnect and close this client session' },
    ],
  },
  {
    title: 'Canvases & Synchronization',
    items: [
      {
        cmd: 'create_canvas <h> <w> <bg_color>',
        desc: 'Create canvas (height × width px, base-10 uint32 ARGB color)',
      },
      { cmd: 'destroy_canvas <cid>', desc: 'Destroy canvas when no other active editors remain' },
      { cmd: 'share_canvas <cid> <username>', desc: 'Grant another user edit access to your canvas' },
      { cmd: 'barrier <cid>', desc: 'Wait until all active editors on <cid> also call barrier' },
      {
        cmd: 'generate <cid> <name> <start> <end> <fps>',
        desc: 'Render frames <start>..=<end> at <fps> into <name>.mp4',
      },
    ],
  },
  {
    title: 'Sprites',
    items: [
      { cmd: 'create_sprite <bmp_path>', desc: 'Load an uploaded 32-bit ARGB BMPv5 sprite (upload via Videos & Sprites)' },
      { cmd: 'create_rectangle <w> <h> <color> <0|1>', desc: 'Create rectangle sprite (0=outline, 1=filled)' },
      { cmd: 'create_circle <r> <color> <0|1>', desc: 'Create circle sprite of radius <r>' },
      { cmd: 'destroy_sprite <sid>', desc: 'Destroy unused sprite' },
    ],
  },
  {
    title: 'Placements & Motion Kinematics',
    items: [
      { cmd: 'place_sprite <cid> <sid> <x> <y>', desc: 'Place sprite <sid> onto canvas <cid> at (x, y)' },
      {
        cmd: 'set_animation_params <pid> <vx> <vy> <ax> <ay>',
        desc: 'Set velocity (px/s) and acceleration (px/s²) on placement <pid>',
      },
      { cmd: 'placement_up | placement_down <pid>', desc: 'Move placement up or down one z-order layer' },
      { cmd: 'placement_top | placement_bottom <pid>', desc: 'Bring placement to front or send to back' },
      { cmd: 'destroy_placement <pid>', desc: 'Remove placement from canvas' },
    ],
  },
];

/** Example RPC session shown in the help modal. */
export const QUICKSTART_SCRIPT = `Login alice
create_canvas 240 320 0
create_circle 20 4293870660 1
create_rectangle 40 24 4281917432 1
place_sprite 1 1 30 100
place_sprite 1 2 220 100
set_animation_params 1 60 0 0 0
set_animation_params 2 -40 10 0 0
generate 1 demo 0 3 15
Disconnect`;
