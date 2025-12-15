'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/auth-store';
import toast from 'react-hot-toast';
import { Logo } from '@/components/Logo';

export default function LoginPage() {
  const router = useRouter();
  const { login, loginGoogle, isLoading, error, clearError } = useAuthStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [emailError, setEmailError] = useState(false);
  const [passwordError, setPasswordError] = useState(false);

  const validateEmail = (value: string) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(value);
  };

  const handleEmailBlur = () => {
    if (email && !validateEmail(email)) {
      setEmailError(true);
    } else {
      setEmailError(false);
    }
  };

  const handlePasswordBlur = () => {
    if (password && password.length < 6) {
      setPasswordError(true);
    } else {
      setPasswordError(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();

    if (!validateEmail(email)) {
      setEmailError(true);
      return;
    }

    if (password.length < 6) {
      setPasswordError(true);
      return;
    }

    try {
      await login(email, password);
      toast.success('Login realizado com sucesso!');
      router.push('/projects');
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleGoogleLogin = async () => {
    clearError();

    try {
      await loginGoogle();
      toast.success('Login realizado com sucesso!');
      router.push('/projects');
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  return (
    <>
      <style jsx global>{`
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }

        :root {
          --primary: #0ea5e9;
          --primary-dark: #0284c7;
          --primary-light: #38bdf8;
          --accent: #8b5cf6;
          --success: #22c55e;
          --warning: #f59e0b;
          --danger: #ef4444;

          --bg-gradient-start: #0f172a;
          --bg-gradient-end: #1e293b;

          --card-bg: rgba(255, 255, 255, 0.03);
          --card-border: rgba(255, 255, 255, 0.1);

          --text-primary: #f8fafc;
          --text-secondary: #94a3b8;
          --text-muted: #64748b;

          --input-bg: rgba(255, 255, 255, 0.05);
          --input-border: rgba(255, 255, 255, 0.1);
          --input-focus: rgba(14, 165, 233, 0.5);
        }

        .bg-animation {
          position: fixed;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          pointer-events: none;
          overflow: hidden;
          z-index: 0;
        }

        .bg-circle {
          position: absolute;
          border-radius: 50%;
          opacity: 0.1;
          animation: float 20s infinite ease-in-out;
        }

        .bg-circle:nth-child(1) {
          width: 600px;
          height: 600px;
          background: var(--primary);
          top: -200px;
          right: -100px;
          animation-delay: 0s;
        }

        .bg-circle:nth-child(2) {
          width: 400px;
          height: 400px;
          background: var(--accent);
          bottom: -100px;
          left: -100px;
          animation-delay: -5s;
        }

        .bg-circle:nth-child(3) {
          width: 300px;
          height: 300px;
          background: var(--primary-light);
          top: 50%;
          left: 50%;
          animation-delay: -10s;
        }

        @keyframes float {
          0%, 100% { transform: translate(0, 0) scale(1); }
          25% { transform: translate(30px, -30px) scale(1.05); }
          50% { transform: translate(-20px, 20px) scale(0.95); }
          75% { transform: translate(20px, 30px) scale(1.02); }
        }

        .grid-pattern {
          position: fixed;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          background-image:
            linear-gradient(rgba(255,255,255,0.02) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,0.02) 1px, transparent 1px);
          background-size: 50px 50px;
          z-index: 1;
          pointer-events: none;
        }

        .login-container {
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 40px 20px;
          position: relative;
          z-index: 2;
          background: linear-gradient(135deg, var(--bg-gradient-start) 0%, var(--bg-gradient-end) 100%);
          color: var(--text-primary);
        }

        .login-card {
          width: 100%;
          max-width: 440px;
          background: var(--card-bg);
          backdrop-filter: blur(20px);
          border: 1px solid var(--card-border);
          border-radius: 24px;
          padding: 48px 40px;
          animation: cardAppear 0.6s ease-out;
          box-shadow:
            0 4px 6px -1px rgba(0, 0, 0, 0.1),
            0 2px 4px -1px rgba(0, 0, 0, 0.06),
            0 0 0 1px rgba(255, 255, 255, 0.05) inset;
        }

        @keyframes cardAppear {
          from {
            opacity: 0;
            transform: translateY(30px) scale(0.95);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        .logo {
          text-align: center;
          margin-bottom: 12px;
          animation: logoAppear 0.8s ease-out 0.2s both;
        }

        @keyframes logoAppear {
          from {
            opacity: 0;
            transform: translateY(-20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .logo-icon {
          width: 64px;
          height: 64px;
          display: flex;
          align-items: center;
          justify-content: center;
          margin: 0 auto 16px;
          flex-shrink: 0;
        }

        .logo-icon img {
          width: 100%;
          height: 100%;
          object-fit: contain;
        }

        @keyframes pulse {
          0%, 100% { box-shadow: 0 8px 32px rgba(14, 165, 233, 0.3); }
          50% { box-shadow: 0 8px 48px rgba(14, 165, 233, 0.5); }
        }

        .logo-text {
          font-size: 28px;
          font-weight: 800;
          background: linear-gradient(135deg, var(--text-primary) 0%, var(--primary-light) 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
        }

        .slogan {
          text-align: center;
          margin-bottom: 36px;
          animation: sloganAppear 0.8s ease-out 0.4s both;
        }

        @keyframes sloganAppear {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .slogan-text {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
          font-size: 14px;
          font-weight: 600;
          color: var(--text-secondary);
          letter-spacing: 2px;
          text-transform: uppercase;
        }

        .slogan-word {
          display: flex;
          align-items: center;
          gap: 8px;
          opacity: 0;
          animation: wordAppear 0.5s ease-out forwards;
        }

        .slogan-word:nth-child(1) { animation-delay: 0.6s; }
        .slogan-word:nth-child(2) { animation-delay: 0.8s; }
        .slogan-word:nth-child(3) { animation-delay: 1s; }

        @keyframes wordAppear {
          from {
            opacity: 0;
            transform: translateX(-10px);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }

        .slogan-dot {
          width: 4px;
          height: 4px;
          background: var(--primary);
          border-radius: 50%;
        }

        .slogan-icon {
          width: 20px;
          height: 20px;
          color: var(--primary);
        }

        .login-form {
          animation: formAppear 0.8s ease-out 0.3s both;
        }

        @keyframes formAppear {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        .form-group {
          margin-bottom: 20px;
          position: relative;
        }

        .form-label {
          display: block;
          font-size: 13px;
          font-weight: 500;
          color: var(--text-secondary);
          margin-bottom: 8px;
          transition: color 0.3s;
        }

        .form-input-wrapper {
          position: relative;
        }

        .form-input {
          width: 100%;
          padding: 14px 16px;
          padding-left: 48px;
          background: var(--input-bg);
          border: 2px solid var(--input-border);
          border-radius: 12px;
          font-size: 15px;
          color: var(--text-primary);
          transition: all 0.3s ease;
          outline: none;
          font-family: inherit;
        }

        .form-input::placeholder {
          color: var(--text-muted);
        }

        .form-input:hover {
          border-color: rgba(255, 255, 255, 0.2);
          background: rgba(255, 255, 255, 0.07);
        }

        .form-input:focus {
          border-color: var(--primary);
          background: rgba(14, 165, 233, 0.1);
          box-shadow: 0 0 0 4px var(--input-focus);
        }

        .form-input:focus ~ .input-icon {
          color: var(--primary);
          transform: translateY(-50%) scale(1.1);
        }

        .input-icon {
          position: absolute;
          left: 16px;
          top: 50%;
          transform: translateY(-50%);
          width: 20px;
          height: 20px;
          color: var(--text-muted);
          transition: all 0.3s ease;
          pointer-events: none;
        }

        .password-toggle {
          position: absolute;
          right: 16px;
          top: 50%;
          transform: translateY(-50%);
          background: none;
          border: none;
          color: var(--text-muted);
          cursor: pointer;
          padding: 4px;
          transition: color 0.3s;
        }

        .password-toggle:hover {
          color: var(--text-primary);
        }

        .form-options {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 24px;
        }

        .remember-me {
          display: flex;
          align-items: center;
          gap: 10px;
          cursor: pointer;
        }

        .checkbox-custom {
          width: 20px;
          height: 20px;
          background: var(--input-bg);
          border: 2px solid var(--input-border);
          border-radius: 6px;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.3s ease;
        }

        .checkbox-custom svg {
          width: 12px;
          height: 12px;
          color: white;
          opacity: 0;
          transform: scale(0);
          transition: all 0.2s ease;
        }

        .remember-me input {
          display: none;
        }

        .remember-me input:checked + .checkbox-custom {
          background: var(--primary);
          border-color: var(--primary);
        }

        .remember-me input:checked + .checkbox-custom svg {
          opacity: 1;
          transform: scale(1);
        }

        .remember-me span {
          font-size: 14px;
          color: var(--text-secondary);
        }

        .forgot-password {
          font-size: 14px;
          color: var(--primary);
          text-decoration: none;
          font-weight: 500;
          transition: all 0.3s ease;
        }

        .forgot-password:hover {
          color: var(--primary-light);
          text-decoration: underline;
        }

        .btn {
          width: 100%;
          padding: 16px 24px;
          border-radius: 12px;
          font-size: 15px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.3s ease;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          border: none;
          position: relative;
          overflow: hidden;
          font-family: inherit;
        }

        .btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .btn-primary {
          background: linear-gradient(135deg, var(--primary) 0%, var(--primary-dark) 100%);
          color: white;
          box-shadow: 0 4px 15px rgba(14, 165, 233, 0.4);
        }

        .btn-primary::before {
          content: '';
          position: absolute;
          top: 0;
          left: -100%;
          width: 100%;
          height: 100%;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.2), transparent);
          transition: left 0.5s ease;
        }

        .btn-primary:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 8px 25px rgba(14, 165, 233, 0.5);
        }

        .btn-primary:hover:not(:disabled)::before {
          left: 100%;
        }

        .btn-primary:active:not(:disabled) {
          transform: translateY(0);
        }

        .divider {
          display: flex;
          align-items: center;
          gap: 16px;
          margin: 24px 0;
        }

        .divider-line {
          flex: 1;
          height: 1px;
          background: var(--input-border);
        }

        .divider-text {
          font-size: 13px;
          color: var(--text-muted);
          text-transform: uppercase;
          letter-spacing: 1px;
        }

        .btn-google {
          background: rgba(255, 255, 255, 0.05);
          border: 2px solid var(--input-border);
          color: var(--text-primary);
        }

        .btn-google:hover:not(:disabled) {
          background: rgba(255, 255, 255, 0.1);
          border-color: rgba(255, 255, 255, 0.2);
          transform: translateY(-2px);
        }

        .google-icon {
          width: 20px;
          height: 20px;
        }

        .signup-link {
          text-align: center;
          margin-top: 32px;
          padding-top: 24px;
          border-top: 1px solid var(--input-border);
        }

        .signup-link p {
          font-size: 14px;
          color: var(--text-secondary);
        }

        .signup-link a {
          color: var(--primary);
          text-decoration: none;
          font-weight: 600;
          transition: color 0.3s;
        }

        .signup-link a:hover {
          color: var(--primary-light);
          text-decoration: underline;
        }

        .features-preview {
          position: fixed;
          bottom: 40px;
          left: 50%;
          transform: translateX(-50%);
          display: flex;
          gap: 32px;
          padding: 16px 32px;
          background: var(--card-bg);
          backdrop-filter: blur(20px);
          border: 1px solid var(--card-border);
          border-radius: 16px;
          animation: featuresAppear 0.8s ease-out 1.2s both;
          z-index: 10;
        }

        @keyframes featuresAppear {
          from {
            opacity: 0;
            transform: translateX(-50%) translateY(30px);
          }
          to {
            opacity: 1;
            transform: translateX(-50%) translateY(0);
          }
        }

        .feature-item {
          display: flex;
          align-items: center;
          gap: 12px;
          animation: featureFloat 3s infinite ease-in-out;
        }

        .feature-item:nth-child(1) { animation-delay: 0s; }
        .feature-item:nth-child(2) { animation-delay: 0.5s; }
        .feature-item:nth-child(3) { animation-delay: 1s; }

        @keyframes featureFloat {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-3px); }
        }

        .feature-icon {
          width: 40px;
          height: 40px;
          border-radius: 10px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 18px;
        }

        .feature-icon.blue { background: rgba(14, 165, 233, 0.2); }
        .feature-icon.green { background: rgba(34, 197, 94, 0.2); }
        .feature-icon.purple { background: rgba(139, 92, 246, 0.2); }

        .feature-text {
          font-size: 13px;
          font-weight: 500;
          color: var(--text-secondary);
        }

        .btn-loading {
          pointer-events: none;
        }

        .btn-loading .btn-text {
          opacity: 0;
        }

        .spinner {
          position: absolute;
          width: 24px;
          height: 24px;
          border: 3px solid rgba(255,255,255,0.3);
          border-top-color: white;
          border-radius: 50%;
          animation: spin 0.8s linear infinite;
        }

        @keyframes spin {
          to { transform: rotate(360deg); }
        }

        .form-input.success {
          border-color: var(--success);
          animation: successPulse 0.3s ease;
        }

        @keyframes successPulse {
          0% { transform: scale(1); }
          50% { transform: scale(1.05); }
          100% { transform: scale(1); }
        }

        .form-input.error {
          border-color: var(--danger);
          animation: shake 0.4s ease;
        }

        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-5px); }
          75% { transform: translateX(5px); }
        }

        .error-message {
          position: absolute;
          bottom: -22px;
          left: 0;
          font-size: 12px;
          color: var(--danger);
          display: flex;
          align-items: center;
          gap: 4px;
          opacity: 0;
          transform: translateY(-5px);
          transition: all 0.3s ease;
        }

        .error-message.show {
          opacity: 1;
          transform: translateY(0);
        }

        @media (max-width: 768px) {
          .login-card {
            padding: 36px 24px;
            border-radius: 20px;
          }

          .logo-icon {
            width: 56px;
            height: 56px;
          }

          .logo-text {
            font-size: 24px;
          }

          .slogan-text {
            flex-direction: column;
            gap: 8px;
          }

          .slogan-word {
            justify-content: center;
          }

          .features-preview {
            position: relative;
            bottom: auto;
            left: auto;
            transform: none;
            flex-direction: column;
            gap: 16px;
            margin-top: 32px;
            width: 100%;
            max-width: 440px;
            animation: featuresAppearMobile 0.8s ease-out 1.2s both;
          }

          @keyframes featuresAppearMobile {
            from {
              opacity: 0;
              transform: translateY(20px);
            }
            to {
              opacity: 1;
              transform: translateY(0);
            }
          }

          .login-container {
            flex-direction: column;
            padding: 20px;
            padding-bottom: 40px;
          }
        }
      `}</style>

      <div className="bg-animation">
        <div className="bg-circle"></div>
        <div className="bg-circle"></div>
        <div className="bg-circle"></div>
      </div>
      <div className="grid-pattern"></div>

      <div className="login-container">
        <div className="login-card">
          <div className="logo">
            <div className="logo-icon">
              <Logo className="w-12 h-12" />
            </div>
            <div className="logo-text">Template Fácil</div>
          </div>

          <div className="slogan">
            <div className="slogan-text">
              <span className="slogan-word">
                <svg className="slogan-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>
                </svg>
                Anote
              </span>
              <span className="slogan-dot"></span>
              <span className="slogan-word">
                <svg className="slogan-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M2 12h20M2 12l4-4M2 12l4 4M22 12l-4-4M22 12l-4 4"/>
                </svg>
                Meça
              </span>
              <span className="slogan-dot"></span>
              <span className="slogan-word">
                <svg className="slogan-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                  <polyline points="7 10 12 15 17 10"/>
                  <line x1="12" y1="15" x2="12" y2="3"/>
                </svg>
                Exporte
              </span>
            </div>
          </div>

          <form className="login-form" onSubmit={handleEmailLogin}>
            <div className="form-group">
              <label className="form-label" htmlFor="email">E-mail</label>
              <div className="form-input-wrapper">
                <input
                  type="email"
                  id="email"
                  className={`form-input ${emailError ? 'error' : ''}`}
                  placeholder="seu@email.com"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setEmailError(false);
                  }}
                  onBlur={handleEmailBlur}
                  required
                />
                <svg className="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                  <polyline points="22,6 12,13 2,6"/>
                </svg>
              </div>
              <span className={`error-message ${emailError ? 'show' : ''}`}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10"/>
                  <line x1="12" y1="8" x2="12" y2="12"/>
                  <line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
                E-mail inválido
              </span>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="password">Senha</label>
              <div className="form-input-wrapper">
                <input
                  type={showPassword ? 'text' : 'password'}
                  id="password"
                  className={`form-input ${passwordError ? 'error' : ''}`}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setPasswordError(false);
                  }}
                  onBlur={handlePasswordBlur}
                  required
                />
                <svg className="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                  <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                </svg>
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    {showPassword ? (
                      <>
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
                        <line x1="1" y1="1" x2="23" y2="23"/>
                      </>
                    ) : (
                      <>
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                        <circle cx="12" cy="12" r="3"/>
                      </>
                    )}
                  </svg>
                </button>
              </div>
              <span className={`error-message ${passwordError ? 'show' : ''}`}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10"/>
                  <line x1="12" y1="8" x2="12" y2="12"/>
                  <line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
                Senha deve ter no mínimo 6 caracteres
              </span>
            </div>

            <div className="form-options">
              <label className="remember-me">
                <input
                  type="checkbox"
                  id="remember"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                <span className="checkbox-custom">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                    <polyline points="20 6 9 17 4 12"/>
                  </svg>
                </span>
                <span>Lembrar de mim</span>
              </label>
              <Link href="/forgot-password" className="forgot-password">
                Esqueci minha senha
              </Link>
            </div>

            <button type="submit" className={`btn btn-primary ${isLoading ? 'btn-loading' : ''}`} disabled={isLoading}>
              <span className="btn-text">Entrar</span>
              {isLoading && <div className="spinner"></div>}
            </button>

            <div className="divider">
              <span className="divider-line"></span>
              <span className="divider-text">ou</span>
              <span className="divider-line"></span>
            </div>

            <button type="button" className="btn btn-google" onClick={handleGoogleLogin} disabled={isLoading}>
              <svg className="google-icon" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
              Continuar com Google
            </button>
          </form>

          <div className="signup-link">
            <p>Não tem uma conta? <Link href="/register">Criar conta grátis</Link></p>
          </div>
        </div>

        <div className="features-preview">
          <div className="feature-item">
            <div className="feature-icon blue">📏</div>
            <span className="feature-text">Medições calibradas</span>
          </div>
          <div className="feature-item">
            <div className="feature-icon green">🏷️</div>
            <span className="feature-text">Carimbos prontos</span>
          </div>
          <div className="feature-item">
            <div className="feature-icon purple">📄</div>
            <span className="feature-text">Export em PDF</span>
          </div>
        </div>
      </div>
    </>
  );
}
