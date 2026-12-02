import React, { useState } from 'react';
import { Monitor, Lock } from 'lucide-react';
import { COMPETITION_TITLE, OFFICE_NAME } from '../../../shared/constants';
import type { ManagerSessionUser } from '../../../shared/types';
import { api, ApiError } from '../../lib/api';
import { BlitzenEmblemSvg, RudolphEmblemSvg } from '../svg/BroadcastArt';

interface LoginScreenProps {
  onSuccess: (user: ManagerSessionUser) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onSuccess }) => {
  const [username, setUsername] = useState('manager');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.login(username, password);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="mgr-shell"
      style={{
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div className="card card-gold" style={{ maxWidth: 440, width: '100%', padding: 28 }}>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 14, marginBottom: 14 }}>
          <RudolphEmblemSvg size={48} />
          <BlitzenEmblemSvg size={48} />
        </div>

        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <div style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--gold-bright)', letterSpacing: '0.1em' }}>
            {OFFICE_NAME}
          </div>
          <h1
            style={{
              margin: '6px 0 4px',
              fontFamily: 'var(--font-serif)',
              fontSize: 22,
              lineHeight: 1.25,
            }}
          >
            {COMPETITION_TITLE}
          </h1>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-muted)' }}>
            Manager Sign-In · Live Scoreboard Control
          </p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 5, color: 'var(--ice-bright)' }}>
              Username
            </label>
            <input
              className="input"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 5, color: 'var(--ice-bright)' }}>
              Password
            </label>
            <input
              className="input"
              type="password"
              autoComplete="current-password"
              placeholder="Enter manager password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {error && (
            <div
              role="alert"
              style={{
                padding: '10px 12px',
                borderRadius: 10,
                background: 'rgba(220, 38, 38, 0.2)',
                border: '1px solid rgba(248, 113, 113, 0.55)',
                color: '#FECACA',
                fontSize: 13.5,
                fontWeight: 600,
              }}
            >
              {error}
            </div>
          )}

          <button className="btn btn-primary" type="submit" disabled={loading} style={{ padding: '12px 16px' }}>
            <Lock size={16} />
            {loading ? 'Signing In…' : 'Sign In as Manager'}
          </button>
        </form>

        <div
          style={{
            marginTop: 20,
            paddingTop: 16,
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            alignItems: 'center',
          }}
        >
          <a href="/tv" className="btn btn-ghost" style={{ width: '100%' }}>
            <Monitor size={16} />
            Open Read-Only Office TV Screen (/tv)
          </a>
          <span style={{ fontSize: 12, color: 'var(--text-dim)', textAlign: 'center' }}>
            Office TV display requires no sign-in and stays read-only.
          </span>
        </div>
      </div>
    </div>
  );
};
