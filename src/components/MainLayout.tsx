import { Outlet, NavLink } from 'react-router-dom';
import { Github, Linkedin } from './Icons';

const navItems = [
  { to: '/', label: 'Home' },
  { to: '/projects', label: 'Projects' },
  { to: '/education', label: 'Education' },
  { to: '/hobbies', label: 'Hobbies' },
];

export function MainLayout() {
  return (
    <div className="min-h-screen flex flex-col max-w-3xl lg:max-w-5xl mx-auto">
      {/* ── Global background blobs ── */}
      <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
        <div className="absolute -top-[12%] -right-[6%] w-[580px] h-[580px] rounded-full bg-mesh-1 opacity-70 blur-[100px] animate-float" />
        <div className="absolute -bottom-[18%] -left-[8%] w-[640px] h-[640px] rounded-full bg-mesh-2 opacity-60 blur-[110px] animate-float-alt stagger-2" />
        <div className="absolute top-[38%] left-[38%] w-[420px] h-[420px] rounded-full bg-mesh-3 opacity-50 blur-[90px] animate-float-slow stagger-4" />
        <div className="absolute bottom-[5%] right-[2%] w-[380px] h-[380px] rounded-full bg-mesh-1 opacity-50 blur-[85px] animate-float-alt stagger-1" />
        <div className="absolute -top-[5%] -left-[4%] w-[340px] h-[340px] rounded-full bg-mesh-2 opacity-45 blur-[80px] animate-float-slow stagger-6" />
        <div className="absolute top-[20%] right-[8%] w-[300px] h-[300px] rounded-full bg-mesh-3 opacity-40 blur-[70px] animate-float stagger-3" />
      </div>
      {/* ── Floating Pill Navbar ── */}
      <header className="fixed top-0 left-0 right-0 z-50 flex justify-center pt-5 px-4">
        <nav
          id="main-nav"
          className="glass rounded-full px-1.5 py-1.5 shadow-lg shadow-black/[0.04] max-w-3xl lg:max-w-5xl mx-auto w-full"
        >
          <ul className="flex items-center gap-0.5 justify-between mx-12">
            {navItems.map(({ to, label }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={to === '/'}
                  className={({ isActive }) =>
                    [
                      'block px-4 py-2 rounded-full text-sm font-medium',
                      'transition-all duration-300 ease-out',
                      isActive
                        ? 'bg-primary text-white shadow-md shadow-primary/20'
                        : 'text-text-secondary hover:text-text hover:bg-surface-hover',
                    ].join(' ')
                  }
                >
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      {/* ── Main Content ── */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* ── Footer ── */}
      <footer className="border-t border-border py-8 mt-auto">
        <div className="px-4 flex items-center justify-between">
          <p className="text-sm text-text-tertiary">
            &copy; {new Date().getFullYear()} Ruiheng Shao
          </p>
          <div className="flex items-center gap-4">
            <a
              href="https://github.com/HenryShaoR"
              target="_blank"
              rel="noopener noreferrer"
              className="text-text-tertiary hover:text-primary transition-colors duration-300"
              aria-label="GitHub"
            >
              <Github className="w-5 h-5" />
            </a>
            <a
              href="https://www.linkedin.com/in/ruihengshao"
              target="_blank"
              rel="noopener noreferrer"
              className="text-text-tertiary hover:text-primary transition-colors duration-300"
              aria-label="LinkedIn"
            >
              <Linkedin className="w-5 h-5" />
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
