import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ErrorMessage } from '../components/Feedback';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../services/api';

function useRedirectAfterAuth() {
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';
  return () => navigate(from, { replace: true });
}

export function LoginPage() {
  const { login } = useAuth();
  const redirect = useRedirectAfterAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await login(email, password);
      redirect();
    } catch (err) {
      setError(getErrorMessage(err));
      setSubmitting(false);
    }
  }

  return (
    <section className="container auth">
      <form className="panel form" onSubmit={handleSubmit} aria-label="Connexion">
        <h1>Connexion</h1>
        <p className="muted">Votre panier invité sera conservé.</p>
        <label>
          E-mail
          <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          Mot de passe
          <input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {error && <ErrorMessage message={error} />}
        <button type="submit" className="btn btn--primary btn--block" disabled={submitting}>
          {submitting ? 'Connexion…' : 'Se connecter'}
        </button>
        <p>
          Pas encore de compte ? <Link to="/register">Créer un compte</Link>
        </p>
      </form>
    </section>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const redirect = useRedirectAfterAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await register(name, email, password);
      redirect();
    } catch (err) {
      setError(getErrorMessage(err));
      setSubmitting(false);
    }
  }

  return (
    <section className="container auth">
      <form className="panel form" onSubmit={handleSubmit} aria-label="Inscription">
        <h1>Créer un compte</h1>
        <label>
          Nom
          <input required minLength={2} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          E-mail
          <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          Mot de passe <span className="muted">(8 caractères minimum)</span>
          <input
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {error && <ErrorMessage message={error} />}
        <button type="submit" className="btn btn--primary btn--block" disabled={submitting}>
          {submitting ? 'Création…' : 'Créer mon compte'}
        </button>
        <p>
          Déjà inscrit ? <Link to="/login">Se connecter</Link>
        </p>
      </form>
    </section>
  );
}
