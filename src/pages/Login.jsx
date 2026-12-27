import { useState } from 'react';
import { logIn, securityProblem } from '../services/security';
import { KeyRound, Lock, Mail, AlertCircle, Eye, EyeOff } from 'lucide-react';
import './Login.css';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [sendCode, setSendCode] = useState(null); // set when the password was right and a code is needed
  const [code, setCode] = useState('');

  const handleCode = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      await sendCode(code);
    } catch (err) {
      console.error(err);
      setError(securityProblem(err));
      setCode('');
      if (err.code === 'auth/totp-challenge-timeout') setSendCode(null);
    } finally {
      setIsLoading(false);
    }
  };

  const handleEmailLogin = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      const next = await logIn(email, password);
      if (next) setSendCode(() => next);
    } catch (err) {
      console.error(err);
      if (err.code === 'auth/network-request-failed') {
        setError('No connection. Please check your internet and try again.');
      } else if (err.code === 'auth/too-many-requests') {
        setError('Too many attempts. Please wait a few minutes and try again.');
      } else {
        setError('Invalid email or password. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-card">
        <div className="login-header">
          <h2>Alizay Baking</h2>
          <p>Admin Dashboard</p>
        </div>
        
        {sendCode ? <form className="login-form" onSubmit={handleCode}>
          {error && <div className="login-error" role="alert"><AlertCircle size={20} /><span>{error}</span></div>}
          <p>Open the authenticator app on your phone and type the 6 digits for Alizay Baking Admin.</p>
          <div className="login-input-wrapper">
            <KeyRound className="login-icon" />
            <input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required autoFocus value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} className="login-input" placeholder="6-digit code" />
          </div>
          <button type="submit" disabled={isLoading || code.length !== 6} className="login-btn-submit">{isLoading ? 'Checking...' : 'Sign In'}</button>
          <button type="button" className="login-btn-guest" onClick={() => { setSendCode(null); setCode(''); setError(''); }}>Back</button>
        </form> : <form className="login-form" onSubmit={handleEmailLogin}>
          {error && (
            <div className="login-error">
              <AlertCircle size={20} />
              <span>{error}</span>
            </div>
          )}
          
          <div className="login-input-wrapper">
            <Mail className="login-icon" />
            <input
              name="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="login-input"
              placeholder="Email address"
            />
          </div>
          
          <div className="login-input-wrapper">
            <Lock className="login-icon" />
            <input
              name="password"
              type={showPassword ? "text" : "password"}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="login-input"
              placeholder="Password"
            />
            <button
              type="button"
              className="login-eye-btn"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="login-btn-submit"
          >
            {isLoading ? 'Authenticating...' : 'Sign In'}
          </button>
        </form>}
      </div>
    </div>
  );
}

