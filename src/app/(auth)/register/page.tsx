'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { useAuthStore } from '@/stores/auth-store';
import { Logo } from '@/components/Logo';

function isValidEmail(value: string) {
  return /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(value.trim());
}

function getPasswordStrength(password: string) {
  let strength = 0;

  if (password.length >= 6) strength++;
  if (password.length >= 8) strength++;
  if (/[A-Z]/.test(password)) strength++;
  if (/[0-9]/.test(password)) strength++;
  if (/[^A-Za-z0-9]/.test(password)) strength++;

  return Math.min(strength, 4);
}

const GLOBAL_STYLES = `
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

  body {
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
    min-height: 100vh;
    background: linear-gradient(135deg, var(--bg-gradient-start) 0%, var(--bg-gradient-end) 100%);
    color: var(--text-primary);
    overflow-x: hidden;
  }

  .ripple {
    position: absolute;
    background: rgba(255, 255, 255, 0.3);
    border-radius: 50%;
    transform: translate(-50%, -50%) scale(0);
    animation: ripple 0.6s linear;
    width: 100px;
    height: 100px;
    pointer-events: none;
  }

  @keyframes ripple {
    to {
      transform: translate(-50%, -50%) scale(4);
      opacity: 0;
    }
  }

  /* ===== ANIMATED BACKGROUND ===== */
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
    left: -100px;
    animation-delay: 0s;
  }

  .bg-circle:nth-child(2) {
    width: 400px;
    height: 400px;
    background: var(--accent);
    bottom: -100px;
    right: -100px;
    animation-delay: -5s;
  }

  .bg-circle:nth-child(3) {
    width: 300px;
    height: 300px;
    background: var(--success);
    top: 40%;
    right: 20%;
    animation-delay: -10s;
  }

  @keyframes float {
    0%,
    100% {
      transform: translate(0, 0) scale(1);
    }
    25% {
      transform: translate(30px, -30px) scale(1.05);
    }
    50% {
      transform: translate(-20px, 20px) scale(0.95);
    }
    75% {
      transform: translate(20px, 30px) scale(1.02);
    }
  }

  /* ===== GRID PATTERN ===== */
  .grid-pattern {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background-image: linear-gradient(rgba(255, 255, 255, 0.02) 1px, transparent 1px),
      linear-gradient(90deg, rgba(255, 255, 255, 0.02) 1px, transparent 1px);
    background-size: 50px 50px;
    z-index: 1;
    pointer-events: none;
  }

  /* ===== BENEFITS ===== */
  .benefits {
    position: fixed;
    left: 40px;
    top: 50%;
    transform: translateY(-50%);
    display: flex;
    flex-direction: column;
    gap: 20px;
    z-index: 10;
  }

  .benefit-item {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 16px 20px;
    background: var(--card-bg);
    backdrop-filter: blur(10px);
    border: 1px solid var(--card-border);
    border-radius: 12px;
    max-width: 280px;
  }

  .benefit-icon {
    width: 44px;
    height: 44px;
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 20px;
    flex-shrink: 0;
  }

  .benefit-icon.blue {
    background: rgba(14, 165, 233, 0.2);
  }

  .benefit-icon.green {
    background: rgba(34, 197, 94, 0.2);
  }

  .benefit-icon.purple {
    background: rgba(139, 92, 246, 0.2);
  }

  .benefit-icon.orange {
    background: rgba(249, 115, 22, 0.2);
  }

  .benefit-content h4 {
    font-size: 14px;
    font-weight: 600;
    color: var(--text-primary);
    margin-bottom: 4px;
  }

  .benefit-content p {
    font-size: 12px;
    color: var(--text-muted);
    line-height: 1.4;
  }

  @media (max-width: 1200px) {
    .benefits {
      display: none;
    }
  }

  /* ===== MAIN CONTAINER ===== */
  .register-container {
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 40px 20px;
    position: relative;
    z-index: 2;
  }

  /* ===== REGISTER CARD ===== */
  .register-card {
    width: 100%;
    max-width: 480px;
    background: var(--card-bg);
    backdrop-filter: blur(20px);
    border: 1px solid var(--card-border);
    border-radius: 24px;
    padding: 40px;
    animation: cardAppear 0.6s ease-out;
    box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06),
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

  /* ===== HEADER ===== */
  .register-header {
    text-align: center;
    margin-bottom: 32px;
  }

  .logo-row {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 12px;
    margin-bottom: 24px;
  }

  .logo-icon {
    width: 48px;
    height: 48px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .logo-icon img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  @keyframes pulse {
    0%,
    100% {
      box-shadow: 0 8px 32px rgba(14, 165, 233, 0.3);
    }
    50% {
      box-shadow: 0 8px 48px rgba(14, 165, 233, 0.5);
    }
  }

  .logo-text {
    font-size: 24px;
    font-weight: 800;
    background: linear-gradient(135deg, var(--text-primary) 0%, var(--primary-light) 100%);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
  }

  .register-title {
    font-size: 22px;
    font-weight: 700;
    color: var(--text-primary);
    margin-bottom: 8px;
  }

  .register-subtitle {
    font-size: 14px;
    color: var(--text-secondary);
  }

  /* ===== PROGRESS STEPS ===== */
  .progress-steps {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    margin-bottom: 32px;
  }

  .step-dot {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 13px;
    font-weight: 600;
    transition: all 0.3s ease;
  }

  .step-dot.active {
    background: var(--primary);
    color: white;
    box-shadow: 0 0 0 4px rgba(14, 165, 233, 0.2);
  }

  .step-dot.completed {
    background: var(--success);
    color: white;
  }

  .step-dot.pending {
    background: var(--input-bg);
    color: var(--text-muted);
    border: 2px solid var(--input-border);
  }

  .step-line {
    width: 40px;
    height: 2px;
    background: var(--input-border);
    transition: background 0.3s ease;
  }

  .step-line.completed {
    background: var(--success);
  }

  /* ===== FORM ===== */
  .register-form {
    display: block;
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

  .form-input:focus + .input-icon {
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

  /* ===== PASSWORD STRENGTH ===== */
  .password-strength {
    margin-top: 8px;
    opacity: 0;
    transform: translateY(-5px);
    transition: all 0.3s ease;
  }

  .password-strength.visible {
    opacity: 1;
    transform: translateY(0);
  }

  .strength-bar {
    display: flex;
    gap: 4px;
    margin-bottom: 6px;
  }

  .strength-segment {
    flex: 1;
    height: 4px;
    background: var(--input-border);
    border-radius: 2px;
    transition: background 0.3s ease;
  }

  .strength-segment.weak {
    background: var(--danger);
  }

  .strength-segment.medium {
    background: var(--warning);
  }

  .strength-segment.strong {
    background: var(--success);
  }

  .strength-text {
    font-size: 12px;
    color: var(--text-muted);
  }

  .strength-text.weak {
    color: var(--danger);
  }

  .strength-text.medium {
    color: var(--warning);
  }

  .strength-text.strong {
    color: var(--success);
  }

  /* ===== TERMS ===== */
  .terms-group {
    margin-bottom: 24px;
  }

  .terms-checkbox {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    cursor: pointer;
  }

  .terms-checkbox input {
    display: none;
  }

  .checkbox-custom {
    width: 22px;
    height: 22px;
    min-width: 22px;
    background: var(--input-bg);
    border: 2px solid var(--input-border);
    border-radius: 6px;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.3s ease;
    margin-top: 2px;
  }

  .checkbox-custom svg {
    width: 14px;
    height: 14px;
    color: white;
    opacity: 0;
    transform: scale(0);
    transition: all 0.2s ease;
  }

  .terms-checkbox input:checked + .checkbox-custom {
    background: var(--primary);
    border-color: var(--primary);
  }

  .terms-checkbox input:checked + .checkbox-custom svg {
    opacity: 1;
    transform: scale(1);
  }

  .terms-text {
    font-size: 14px;
    color: var(--text-secondary);
    line-height: 1.5;
  }

  .terms-text a {
    color: var(--primary);
    text-decoration: none;
    font-weight: 500;
  }

  .terms-text a:hover {
    text-decoration: underline;
  }

  /* ===== BUTTONS ===== */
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
    background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.2), transparent);
    transition: left 0.5s ease;
  }

  .btn-primary:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 25px rgba(14, 165, 233, 0.5);
  }

  .btn-primary:hover::before {
    left: 100%;
  }

  .btn-primary:active {
    transform: translateY(0);
  }

  .btn-primary:disabled {
    opacity: 0.6;
    cursor: not-allowed;
    transform: none;
  }

  .btn-primary:disabled:hover {
    transform: none;
    box-shadow: 0 4px 15px rgba(14, 165, 233, 0.4);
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

  .btn-google:hover {
    background: rgba(255, 255, 255, 0.1);
    border-color: rgba(255, 255, 255, 0.2);
    transform: translateY(-2px);
  }

  .google-icon {
    width: 20px;
    height: 20px;
  }

  /* ===== ERROR STATES ===== */
  .form-input.error {
    border-color: var(--danger);
  }

  .form-input.success {
    border-color: var(--success);
  }

  .error-message {
    position: absolute;
    bottom: -20px;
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

  /* ===== LOADING STATE ===== */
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
    border: 3px solid rgba(255, 255, 255, 0.3);
    border-top-color: white;
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
  }

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }

  /* ===== SUCCESS MODAL ===== */
  .success-modal {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(15, 23, 42, 0.9);
    backdrop-filter: blur(8px);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 100;
    opacity: 0;
    visibility: hidden;
    transition: all 0.3s ease;
  }

  .success-modal.show {
    opacity: 1;
    visibility: visible;
  }

  .success-content {
    background: var(--card-bg);
    border: 1px solid var(--card-border);
    border-radius: 24px;
    padding: 48px;
    text-align: center;
    max-width: 400px;
    transform: scale(0.9);
    transition: transform 0.3s ease;
  }

  .success-modal.show .success-content {
    transform: scale(1);
  }

  .success-icon {
    width: 80px;
    height: 80px;
    background: rgba(34, 197, 94, 0.2);
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    margin: 0 auto 24px;
  }

  .success-icon svg {
    width: 40px;
    height: 40px;
    color: var(--success);
  }

  .success-title {
    font-size: 24px;
    font-weight: 700;
    color: var(--text-primary);
    margin-bottom: 12px;
  }

  .success-message {
    font-size: 14px;
    color: var(--text-secondary);
    margin-bottom: 32px;
    line-height: 1.6;
  }

  .login-link {
    text-align: center;
    margin-top: 28px;
    padding-top: 24px;
    border-top: 1px solid var(--input-border);
  }

  .login-link p {
    font-size: 14px;
    color: var(--text-secondary);
  }

  .login-link a {
    color: var(--primary);
    text-decoration: none;
    font-weight: 600;
    transition: color 0.3s;
  }

  .login-link a:hover {
    color: var(--primary-light);
    text-decoration: underline;
  }

  /* ===== RESPONSIVE ===== */
  @media (max-width: 768px) {
    .register-card {
      padding: 32px 24px;
      border-radius: 20px;
    }

    .logo-icon {
      width: 40px;
      height: 40px;
      font-size: 20px;
    }

    .logo-text {
      font-size: 20px;
    }

    .register-title {
      font-size: 20px;
    }

    .register-container {
      padding: 20px;
    }

    .progress-steps {
      transform: scale(0.9);
    }
  }

  :focus-visible {
    outline: 2px solid var(--primary);
    outline-offset: 2px;
  }
`;

type Ripple = { id: number; x: number; y: number };

function RippleButton({
  children,
  onClick,
  disabled,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const nextRippleId = useRef(0);

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled) return;

    const rect = event.currentTarget.getBoundingClientRect();
    const isKeyboardClick = event.detail === 0;
    const x = isKeyboardClick ? rect.width / 2 : event.clientX - rect.left;
    const y = isKeyboardClick ? rect.height / 2 : event.clientY - rect.top;

    const id = nextRippleId.current++;
    setRipples((prev) => [...prev, { id, x, y }]);

    window.setTimeout(() => {
      setRipples((prev) => prev.filter((ripple) => ripple.id !== id));
    }, 600);

    onClick?.(event);
  };

  return (
    <button {...props} disabled={disabled} onClick={handleClick}>
      {children}
      {ripples.map((ripple) => (
        <span key={ripple.id} className="ripple" style={{ left: ripple.x, top: ripple.y }} />
      ))}
    </button>
  );
}

export default function RegisterPage() {
  const router = useRouter();
  const { register, loginGoogle, isLoading, clearError } = useAuthStore();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [nameTouched, setNameTouched] = useState(false);
  const [emailTouched, setEmailTouched] = useState(false);
  const [confirmTouched, setConfirmTouched] = useState(false);

  const [showSuccessModal, setShowSuccessModal] = useState(false);

  const emailValid = useMemo(() => isValidEmail(email), [email]);
  const passwordValid = useMemo(() => password.length >= 6, [password]);
  const passwordsMatch = useMemo(
    () => confirmPassword.length > 0 && confirmPassword === password,
    [confirmPassword, password]
  );
  const passwordStrength = useMemo(() => getPasswordStrength(password), [password]);

  const step1Complete = name.trim().length > 0 && emailValid;
  const step2Complete = step1Complete && passwordValid && passwordsMatch;
  const canSubmit = step2Complete && termsAccepted && !isLoading;

  const strengthMeta = useMemo(() => {
    const strengthClasses = ['weak', 'weak', 'medium', 'strong', 'strong'] as const;
    const strengthTexts = ['Muito fraca', 'Fraca', 'Média', 'Forte', 'Muito forte'];

    return {
      level: passwordStrength,
      className: strengthClasses[passwordStrength],
      label: strengthTexts[passwordStrength],
      visible: password.length > 0,
    };
  }, [password.length, passwordStrength]);

  const showNameError = nameTouched && name.trim().length === 0;
  const showEmailError = emailTouched && email.length > 0 && !emailValid;
  const showConfirmError = confirmTouched && confirmPassword.length > 0 && !passwordsMatch;

  const step3State = useMemo(() => {
    if (!step2Complete) return 'pending';
    if (termsAccepted) return 'completed';
    return 'active';
  }, [step2Complete, termsAccepted]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    clearError();

    setNameTouched(true);
    setEmailTouched(true);
    setConfirmTouched(true);

    if (!name.trim()) return;
    if (!emailValid) return;
    if (!passwordValid) return;
    if (!passwordsMatch) return;
    if (!termsAccepted) return;

    try {
      await register(email.trim(), password, name.trim());
      toast.success('Conta criada com sucesso!');
      setShowSuccessModal(true);
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleGoogleRegister = async () => {
    clearError();

    try {
      await loginGoogle();
      toast.success('Conta criada com sucesso!');
      setShowSuccessModal(true);
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const goToDashboard = () => {
    setShowSuccessModal(false);
    router.push('/projects');
  };

  return (
    <>
      <style jsx global>{GLOBAL_STYLES}</style>
      <div className="bg-animation" aria-hidden="true">
        <div className="bg-circle" />
        <div className="bg-circle" />
        <div className="bg-circle" />
      </div>
      <div className="grid-pattern" aria-hidden="true" />

      <aside className="benefits" aria-hidden="true">
        <div className="benefit-item">
          <div className="benefit-icon blue">✨</div>
          <div className="benefit-content">
            <h4>Grátis para começar</h4>
            <p>5 projetos gratuitos, sem cartão de crédito</p>
          </div>
        </div>
        <div className="benefit-item">
          <div className="benefit-icon green">📏</div>
          <div className="benefit-content">
            <h4>Medições precisas</h4>
            <p>Calibração real em milímetros</p>
          </div>
        </div>
        <div className="benefit-item">
          <div className="benefit-icon purple">🏷️</div>
          <div className="benefit-content">
            <h4>+20 carimbos prontos</h4>
            <p>Achados, anatomia e observações</p>
          </div>
        </div>
        <div className="benefit-item">
          <div className="benefit-icon orange">☁️</div>
          <div className="benefit-content">
            <h4>Salvo na nuvem</h4>
            <p>Acesse de qualquer lugar</p>
          </div>
        </div>
      </aside>

      <div className="register-container">
        <div className="register-card">
          <div className="register-header">
            <div className="logo-row">
              <div className="logo-icon">
                <Logo className="w-12 h-12" />
              </div>
              <div className="logo-text">Template Fácil</div>
            </div>
            <h1 className="register-title">Crie sua conta grátis</h1>
            <p className="register-subtitle">Comece a usar em menos de 1 minuto</p>
          </div>

          <div className="progress-steps" aria-hidden="true">
            <div className={`step-dot ${step1Complete ? 'completed' : 'active'}`}>
              {step1Complete ? (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              ) : (
                '1'
              )}
            </div>
            <div className={`step-line ${step1Complete ? 'completed' : ''}`} />
            <div className={`step-dot ${step2Complete ? 'completed' : step1Complete ? 'active' : 'pending'}`}>
              {step2Complete ? (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              ) : (
                '2'
              )}
            </div>
            <div className={`step-line ${step2Complete ? 'completed' : ''}`} />
            <div className={`step-dot ${step3State}`}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
          </div>

          <form className="register-form" onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="name">
                Nome completo
              </label>
              <div className="form-input-wrapper">
                <input
                  id="name"
                  type="text"
                  className={`form-input ${showNameError ? 'error' : ''}`}
                  placeholder="Seu nome"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onBlur={() => setNameTouched(true)}
                  disabled={isLoading}
                />
                <svg className="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
              </div>
              <span className={`error-message ${showNameError ? 'show' : ''}`}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                Nome é obrigatório
              </span>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="email">
                E-mail
              </label>
              <div className="form-input-wrapper">
                <input
                  id="email"
                  type="email"
                  className={`form-input ${showEmailError ? 'error' : ''}`}
                  placeholder="seu@email.com"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onBlur={() => setEmailTouched(true)}
                  disabled={isLoading}
                />
                <svg className="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                  <polyline points="22,6 12,13 2,6" />
                </svg>
              </div>
              <span className={`error-message ${showEmailError ? 'show' : ''}`}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                E-mail inválido
              </span>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="password">
                Senha
              </label>
              <div className="form-input-wrapper">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  className="form-input"
                  placeholder="Mínimo 6 caracteres"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isLoading}
                />
                <svg className="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((v) => !v)}
                  disabled={isLoading}
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    {showPassword ? (
                      <>
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </>
                    ) : (
                      <>
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </>
                    )}
                  </svg>
                </button>
              </div>

              <div className={`password-strength ${strengthMeta.visible ? 'visible' : ''}`}>
                <div className="strength-bar">
                  {[0, 1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className={`strength-segment ${i < strengthMeta.level ? strengthMeta.className : ''}`}
                    />
                  ))}
                </div>
                <span className={`strength-text ${strengthMeta.className}`}>{strengthMeta.label}</span>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="confirmPassword">
                Confirmar senha
              </label>
              <div className="form-input-wrapper">
                <input
                  id="confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  className={`form-input ${showConfirmError ? 'error' : ''}`}
                  placeholder="Digite a senha novamente"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  onBlur={() => setConfirmTouched(true)}
                  disabled={isLoading}
                />
                <svg className="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowConfirmPassword((v) => !v)}
                  disabled={isLoading}
                  aria-label={showConfirmPassword ? 'Ocultar confirmação de senha' : 'Mostrar confirmação de senha'}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    {showConfirmPassword ? (
                      <>
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </>
                    ) : (
                      <>
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </>
                    )}
                  </svg>
                </button>
              </div>
              <span className={`error-message ${showConfirmError ? 'show' : ''}`}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                As senhas não coincidem
              </span>
            </div>

            <div className="terms-group">
              <label className="terms-checkbox">
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(e) => setTermsAccepted(e.target.checked)}
                  disabled={isLoading}
                />
                <span className="checkbox-custom">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </span>
                <span className="terms-text">
                  Eu concordo com os <a href="#">Termos de Uso</a> e a <a href="#">Política de Privacidade</a>
                </span>
              </label>
            </div>

            <RippleButton
              type="submit"
              className={`btn btn-primary ${isLoading ? 'btn-loading' : ''}`}
              disabled={!canSubmit}
            >
              <span className="btn-text">Criar minha conta</span>
              {isLoading && <div className="spinner" />}
            </RippleButton>

            <div className="divider">
              <span className="divider-line" />
              <span className="divider-text">ou</span>
              <span className="divider-line" />
            </div>

            <RippleButton
              type="button"
              className="btn btn-google"
              onClick={() => {
                void handleGoogleRegister();
              }}
              disabled={isLoading}
            >
              <svg className="google-icon" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              Cadastrar com Google
            </RippleButton>
          </form>

          <div className="login-link">
            <p>
              Já tem uma conta? <Link href="/login">Fazer login</Link>
            </p>
          </div>
        </div>
      </div>

      <div className={`success-modal ${showSuccessModal ? 'show' : ''}`} role="dialog" aria-modal="true">
        <div className="success-content">
          <div className="success-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
          <h2 className="success-title">Conta criada!</h2>
          <p className="success-message">
            Bem-vindo ao Template Fácil!
            <br />
            Você já pode começar a criar seus projetos.
          </p>
          <RippleButton
            className="btn btn-primary"
            type="button"
            onClick={() => goToDashboard()}
          >
            <span className="btn-text">Ir para o Dashboard</span>
          </RippleButton>
        </div>
      </div>
    </>
  );
}
