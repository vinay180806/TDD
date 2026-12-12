import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 text-sm font-semibold transition ${
    isActive ? 'bg-white/15 text-white' : 'text-violet-100 hover:bg-white/10 hover:text-white'
  }`;

/** Top navigation; collapses into a menu on small screens. */
export function Navbar() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);

  const links = user && (
    <>
      <NavLink to="/" end className={linkClass} onClick={() => setOpen(false)}>
        Events
      </NavLink>
      <NavLink to="/bookings" className={linkClass} onClick={() => setOpen(false)}>
        My Bookings
      </NavLink>
      {user.role === 'admin' && (
        <NavLink to="/admin" className={linkClass} onClick={() => setOpen(false)}>
          Manage Events
        </NavLink>
      )}
    </>
  );

  return (
    <header className="sticky top-0 z-40 bg-gradient-to-r from-violet-700 via-purple-700 to-fuchsia-700 shadow-lg">
      <nav className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link to="/" className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-white">
          <img src="/ticket.svg" alt="" className="h-8 w-8 rounded-lg bg-white/90 p-1" />
          TicketHive
        </Link>

        {user && (
          <>
            <div className="hidden items-center gap-1 md:flex">{links}</div>
            <div className="hidden items-center gap-3 md:flex">
              <span className="text-sm text-violet-100">
                Hi, <strong className="text-white">{user.name.split(' ')[0]}</strong>
                {user.role === 'admin' && (
                  <span className="ml-2 rounded-full bg-amber-300 px-2 py-0.5 text-xs font-bold text-amber-900">ADMIN</span>
                )}
              </span>
              <button
                type="button"
                onClick={logout}
                className="rounded-lg border border-white/30 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                Log out
              </button>
            </div>
            <button
              type="button"
              className="rounded-lg p-2 text-white md:hidden"
              aria-label="Toggle menu"
              aria-expanded={open}
              onClick={() => setOpen((o) => !o)}
            >
              ☰
            </button>
          </>
        )}
      </nav>
      {user && open && (
        <div className="flex flex-col gap-1 border-t border-white/10 px-4 pb-4 pt-2 md:hidden">
          {links}
          <button type="button" onClick={logout} className="mt-2 rounded-lg px-3 py-2 text-left text-sm font-semibold text-violet-100">
            Log out ({user.email})
          </button>
        </div>
      )}
    </header>
  );
}
