import { write } from '../storage';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import api, { setToken } from '../api/axios';
export default function Auth({ signup, onSession }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const value = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setError('');
    try {
      if (signup) await api.post('/signup', value);
      const { data } = await api.post('/login', value);
      setToken(data.accessToken);
      write('daymark.session', '1');
      onSession(data.user);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not connect. Try again in a moment.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth">
      <form className="surface" onSubmit={submit}>
        <Link className="subtle" to="/">
          <ArrowLeft size={15} />
          Demo board
        </Link>
        <img alt="Daymark" width="46" height="46" src="/daymark.svg" />
        <h1>{signup ? 'Create your account' : 'Welcome back'}</h1>
        <p>Keep personal boards in sync across devices. Your demo stays in this browser.</p>
        <label>
          Email
          <input name="email" type="email" autoComplete="email" required maxLength={255} />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            autoComplete={signup ? 'new-password' : 'current-password'}
            required
            minLength={signup ? 8 : 1}
            placeholder={signup ? 'At least 8 characters' : ''}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy}>
          {busy ? 'Connecting…' : signup ? 'Create account' : 'Sign in'}
        </button>
        <Link to={signup ? '/login' : '/signup'}>
          {signup ? 'Already registered? Sign in' : 'Create an account'}
        </Link>
      </form>
    </main>
  );
}
