export interface CommandItem {
  cmd: string;
  desc: string;
}

export interface CommandGroup {
  title: string;
  items: CommandItem[];
}

export function CommandGroupList({ groups }: { groups: CommandGroup[] }) {
  return (
    <>
      {groups.map((group) => (
        <div key={group.title}>
          <h3 className="eyebrow mb-2">{group.title}</h3>
          <ul className="divide-y divide-border rounded-xl border border-border bg-bg/50">
            {group.items.map((item) => (
              <li
                key={item.cmd}
                className="flex flex-col gap-1 px-3.5 py-2 sm:flex-row sm:items-baseline sm:gap-3"
              >
                <code className="shrink-0 font-mono text-xs font-medium text-primary sm:w-52">
                  {item.cmd}
                </code>
                <span className="text-xs sm:text-sm text-text-secondary">{item.desc}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}
