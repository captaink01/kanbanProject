import { read, write } from './storage';
import { useEffect, useState } from 'react';
import { Routes, Route, Link, Navigate, useNavigate, useMatch } from 'react-router-dom';
import {
  Compass,
  PanelsTopLeft,
  ChevronRight,
  Plus,
  PanelLeft,
  LogOut,
  RotateCcw,
  Cloud,
  Monitor,
  ArrowRight,
  CheckCircle2,
  X,
} from 'lucide-react';
import api, { restore, setToken } from './api/axios';
import { sampleBoards, newBoard, stats } from './board';
import { Tour, Skeleton, Theme, Dialog, NameForm, Confirm } from './components/Controls';
import Auth from './pages/Auth';
import Dashboard from './pages/Dashboard';
import Board from './pages/Board';
const localKey = 'daymark.demo.v1';
const demoOnly = import.meta.env.DEMO_ONLY;
function readDemo() {
  const saved = read(localKey);
  try {
    const parsed = JSON.parse(saved);
    if (Array.isArray(parsed) && parsed.every((p) => Array.isArray(p?.lists))) return parsed;
  } catch {
    /* Discard unreadable local data. */
  }
  return sampleBoards();
}
function Loading({ error }) {
  return (
    <main className="empty">
      {error ? (
        <>
          <p role="alert">{error}</p>
          <button className="secondary" onClick={() => location.reload()}>
            Try again
          </button>
        </>
      ) : (
        <Skeleton>Opening workspace…</Skeleton>
      )}
    </main>
  );
}
export default function App() {
  const [session, setSession] = useState(() =>
    !demoOnly && read('daymark.session') ? undefined : null,
  );
  const [error, setError] = useState('');
  const navigate = useNavigate();
  useEffect(() => {
    if (session !== undefined) return;
    let active = true;
    restore()
      .then((user) => {
        if (active) setSession(user);
      })
      .catch((err) => {
        if (!active) return;
        if (err.response?.status === 401) {
          write('daymark.session', null);
          setSession(null);
          navigate('/login', { replace: true });
        } else setError('Unable to reconnect to your workspace.');
      });
    return () => {
      active = false;
    };
  }, [session, navigate]);
  function login(user) {
    setSession(user);
    navigate('/projects', { replace: true });
  }
  if (session === undefined) return <Loading error={error} />;
  return (
    <Routes>
      {['login', 'signup'].map((path) => (
        <Route
          key={path}
          path={'/' + path}
          element={
            session || demoOnly ? (
              <Navigate to="/" replace />
            ) : (
              <>
                <div className="auth-theme">
                  <Theme />
                </div>
                <Auth key={path} signup={path === 'signup'} onSession={login} />
              </>
            )
          }
        />
      ))}
      <Route
        path="*"
        element={
          <Workspace
            key={session?.id || 'demo'}
            user={session}
            end={() => {
              setSession(null);
              navigate('/', { replace: true });
            }}
          />
        }
      />
    </Routes>
  );
}
function Workspace({ user, end }) {
  const navigate = useNavigate();
  const match = useMatch('/projects/:id');
  const isRoot = useMatch('/');
  const [projects, setProjects] = useState(() => (user ? null : readDemo()));
  const [error, setError] = useState('');
  const [dialog, setDialog] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, notify] = useState(null);
  const [temporary, setTemporary] = useState(false);
  const [collapsed, toggle] = useState(false);
  useEffect(() => {
    if (!user && !write(localKey, JSON.stringify(projects)))
      queueMicrotask(() => setTemporary(true));
  }, [projects, user]);
  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    api
      .get('/projects', { signal: controller.signal })
      .then((r) => setProjects(r.data))
      .catch(() => {
        if (!controller.signal.aborted) setError('Unable to load projects.');
      });
    return () => controller.abort();
  }, [user]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => notify(null), 3800);
    return () => clearTimeout(timer);
  }, [notice]);
  function toast(message, failed = false) {
    notify({ message, failed });
  }
  if (!projects) return <Loading error={error} />;
  const entries = user ? projects : projects.map((p) => ({ ...p, ...stats(p) }));
  const current = entries.find((p) => p.id === match?.params.id);
  if (isRoot)
    return (
      <Navigate
        replace
        to={user || !projects.length ? '/projects' : '/projects/' + projects[0].id}
      />
    );
  if (match && !current) return <Navigate replace to="/projects" />;
  function close() {
    setDialog(null);
  }
  async function saveProject(data) {
    if (busy) return;
    setBusy(true);
    try {
      const { item, remove } = dialog;
      if (remove) {
        if (user) await api.delete('/projects/' + item.id);
        setProjects((prev) => prev.filter((p) => p.id !== item.id));
        navigate('/projects');
        toast('Project deleted');
      } else if (item) {
        if (user) await api.put('/projects/' + item.id, data);
        setProjects((prev) => prev.map((p) => (p.id === item.id ? { ...p, ...data } : p)));
        toast('Project renamed');
      } else {
        const project = user ? (await api.post('/projects', data)).data : newBoard(data.name);
        setProjects((prev) => [project, ...prev]);
        navigate('/projects/' + project.id);
        toast('Project created');
      }
      close();
    } catch (err) {
      toast(err.response?.data?.error || 'Could not save project.', true);
      close();
    } finally {
      setBusy(false);
    }
  }
  async function logout() {
    try {
      await api.post('/logout');
    } catch {
      toast('Could not sign out. Please retry.', true);
      return;
    }
    write('daymark.session', null);
    setToken(null);
    end();
  }
  function updated(board) {
    setProjects((prev) =>
      prev.map((p) => (p.id === board.id ? (user ? { ...p, ...stats(board) } : board) : p)),
    );
  }
  const avatar = (user?.email || 'Demo').slice(0, 2).toUpperCase();
  const compact = () => toggle(false);
  return (
    <div className={'shell ' + (collapsed ? 'toggled' : '')}>
      <button className="scrim" aria-label="Close navigation" onClick={compact} />
      <aside className="sidebar">
        <div className="brand">
          <img src="/daymark.svg" alt="" width="32" height="32" />
          Daymark
          <button className="icon mobile" aria-label="Close sidebar" onClick={compact}>
            <X />
          </button>
        </div>
        <nav>
          <Link
            className={!current ? 'nav-item selected' : 'nav-item'}
            to="/projects"
            onClick={compact}
          >
            <PanelsTopLeft />
            All projects
          </Link>
          <div className="nav-caption row spread">
            Projects
            <button
              className="icon"
              aria-label="New project"
              onClick={() => {
                setDialog({});
                compact();
              }}
            >
              <Plus />
            </button>
          </div>
          {entries.map((p, i) => (
            <Link
              key={p.id}
              to={'/projects/' + p.id}
              onClick={compact}
              className={'nav-item ' + (p.id === current?.id ? 'selected' : '')}
            >
              <span className={'marker color' + (i % 5)} />
              <span className="truncate">{p.name}</span>
            </Link>
          ))}
        </nav>
        <div className="side-bottom">
          {!user && (
            <button
              className="subtle"
              onClick={() => {
                compact();
                setDialog({ tour: true });
              }}
            >
              <Compass />
              Take a tour
            </button>
          )}
          {!user && (
            <button className="subtle" onClick={() => setDialog({ reset: true })}>
              <RotateCcw />
              Reset demo
            </button>
          )}
          <div className="profile row">
            <span className="avatar">{avatar}</span>
            <div className="truncate">
              <strong>{user?.email || 'Demo workspace'}</strong>
              <small>
                {user ? (
                  <>
                    <Cloud />
                    Cloud account
                  </>
                ) : (
                  <>
                    <Monitor />
                    {temporary ? 'Changes last until reload' : 'Saved in this browser'}
                  </>
                )}
              </small>
            </div>
            {user && (
              <button className="icon" aria-label="Sign out" onClick={logout}>
                <LogOut />
              </button>
            )}
          </div>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar row spread">
          <div className="row crumbs">
            <button className="icon" onClick={() => toggle(!collapsed)} aria-label="Toggle sidebar">
              <PanelLeft />
            </button>
            <Link to="/projects">Projects</Link>
            {current && (
              <>
                <ChevronRight size={14} />
                <strong className="truncate">{current.name}</strong>
              </>
            )}
          </div>
          <div className="row">
            <Theme />
            {!user && !demoOnly && (
              <Link className="secondary" to="/login">
                Sign in <ArrowRight />
              </Link>
            )}
          </div>
        </header>
        {current ? (
          <Board
            key={current.id}
            user={user}
            project={current}
            updated={updated}
            toast={toast}
            projectDialog={setDialog}
          />
        ) : (
          <Dashboard projects={entries} open={setDialog} />
        )}
      </div>
      {dialog?.tour ? (
        <Tour close={close} />
      ) : dialog?.reset ? (
        <Dialog title="Reset demo workspace?" close={close}>
          <p>
            This replaces your local demo projects with fresh examples. Cloud projects are
            unaffected.
          </p>
          <div className="actions">
            <button className="secondary" onClick={close}>
              Cancel
            </button>
            <button
              className="danger"
              onClick={() => {
                setProjects(sampleBoards());
                close();
                compact();
                navigate('/');
                toast('Demo reset');
              }}
            >
              Reset demo
            </button>
          </div>
        </Dialog>
      ) : dialog?.remove ? (
        <Confirm
          busy={busy}
          message={'Delete ' + dialog.item.name + ' and all its tasks?'}
          close={close}
          onConfirm={() => saveProject()}
        />
      ) : (
        dialog && (
          <NameForm
            kind="project"
            item={dialog.item}
            close={close}
            busy={busy}
            save={saveProject}
          />
        )
      )}
      {notice && (
        <div
          className={'toast ' + (notice.failed ? 'failed' : '')}
          role={notice.failed ? 'alert' : 'status'}
        >
          {notice.failed ? <X /> : <CheckCircle2 />}
          {notice.message}
        </div>
      )}
    </div>
  );
}
