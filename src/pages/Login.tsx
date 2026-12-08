import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Compass,
  Mail,
  Lock,
  User,
  Building2,
  ArrowRight,
  AlertCircle,
  Target,
  Users,
  CheckCircle2,
  Play,
  ShieldCheck,
  Clock,
  KeyRound,
  Briefcase,
  Presentation
} from 'lucide-react';
import { authService, SUPER_ADMIN_EMAIL } from '../services/authService';
import { DEMO_CREDENTIALS } from '../services/demoService';

type AuthMode = 'signin' | 'demo' | 'request';

export const Login: React.FC = () => {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [requestedCompany, setRequestedCompany] = useState('');
  const [requestedRole, setRequestedRole] = useState<'Manager' | 'Telecaller' | 'Salesperson'>('Manager');

  const [error, setError] = useState('');
  const [pendingNotice, setPendingNotice] = useState('');
  const [requestSuccess, setRequestSuccess] = useState<{
    name: string;
    email: string;
    company: string;
  } | null>(null);

  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetMessage, setResetMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError('');
    setPendingNotice('');
    setShowForgotPassword(false);
    setResetMessage('');
    if (nextMode !== 'request') {
      setRequestSuccess(null);
    }
  };

  const handleLaunchDemo = () => {
    setError('');
    setPendingNotice('');
    authService.startDemoMode();
    navigate('/dashboard');
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setResetMessage('');

    const targetEmail = (resetEmail || email).trim();
    if (!targetEmail || !targetEmail.includes('@')) {
      setError('Please enter a valid email address to reset your password.');
      return;
    }

    try {
      setLoading(true);
      await authService.sendPasswordResetLink(targetEmail);
      setResetMessage(`Password reset link sent to ${targetEmail}. Please check your inbox.`);
    } catch (err: any) {
      setError(err.message || 'Unable to send password reset email.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setPendingNotice('');

    if (mode === 'demo') {
      handleLaunchDemo();
      return;
    }

    if (!email.trim() || !password) {
      setError('Please fill in all required fields.');
      return;
    }

    if (mode === 'request') {
      if (!name.trim()) {
        setError('Please enter your full name.');
        return;
      }
      if (!requestedCompany.trim()) {
        setError('Please enter your company or workspace name.');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }
    }

    setLoading(true);

    try {
      if (mode === 'request') {
        const created = await authService.requestAccount({
          email,
          password,
          name,
          requestedCompany,
          requestedRole
        });
        setRequestSuccess({
          name: created.name,
          email: created.email,
          company: created.requestedCompany || requestedCompany.trim()
        });
        setPassword('');
      } else {
        await authService.login(email, password);
        navigate('/dashboard');
      }
    } catch (err: any) {
      console.error('Auth error:', err);
      const rawMsg = err?.message || '';
      if (rawMsg.startsWith('PENDING_APPROVAL:')) {
        setPendingNotice(rawMsg.replace('PENDING_APPROVAL:', '').trim());
      } else if (rawMsg.startsWith('REJECTED_ACCOUNT:')) {
        setError(rawMsg.replace('REJECTED_ACCOUNT:', '').trim());
      } else if (rawMsg.startsWith('DEACTIVATED_ACCOUNT:')) {
        setError(rawMsg.replace('DEACTIVATED_ACCOUNT:', '').trim());
      } else if (
        err.code === 'auth/invalid-credential' ||
        err.code === 'auth/wrong-password' ||
        err.code === 'auth/user-not-found'
      ) {
        setError('Invalid email address or password.');
      } else if (err.code === 'auth/email-already-in-use') {
        setError('An account with this email already exists. Try Sign In or reset your password.');
      } else if (err.code === 'auth/weak-password') {
        setError('Password should be at least 6 characters.');
      } else {
        setError(rawMsg || 'Authentication failed. Please check your credentials.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 flex items-center justify-center p-4 md:p-8 lg:p-12 relative overflow-hidden antialiased">
      {/* Ambient background glows */}
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none" />

      {/* Main Content Grid */}
      <div className="max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center z-10">
        {/* Left Column: Product Value Showcase */}
        <div className="lg:col-span-7 space-y-6 text-white order-2 lg:order-1">
          <p className="text-[11px] font-bold uppercase tracking-widest text-blue-300">
            Sales Management System · Lead CRM & Performance
          </p>

          {/* Master Headline */}
          <div className="space-y-3">
            <div className="flex items-center space-x-3.5">
              <div className="w-12 h-12 rounded-2xl bg-blue-600 flex items-center justify-center font-bold text-white shadow-lg shadow-blue-500/30 shrink-0">
                <Compass className="w-7 h-7" />
              </div>
              <div>
                <h1 className="text-3xl lg:text-4xl font-black text-white tracking-tight">KRG ONE PMS</h1>
                <p className="text-xs font-extrabold text-blue-400 uppercase tracking-widest mt-0.5">
                  Your Intelligent Sales Assistant
                </p>
              </div>
            </div>
            <p className="text-sm lg:text-base text-slate-300 font-medium leading-relaxed max-w-xl">
              Designed to help business founders, leadership teams, and sales managers maintain complete visibility and control over their sales operations without manual chasing.
            </p>
          </div>

          {/* Two Connected Modes Showcase */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div className="bg-slate-900/80 border border-slate-800 hover:border-blue-500/40 rounded-2xl p-5 space-y-2.5 transition-all duration-200 shadow-md">
              <div className="w-9 h-9 rounded-xl bg-blue-500/10 border border-blue-400/30 flex items-center justify-center text-blue-400">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-sm text-white">Lead Management CRM</h3>
                <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                  Manage leads, categorized contact directory, sales pipeline, lead allocation, and 1-click WhatsApp & Hostinger Email outreach.
                </p>
              </div>
            </div>

            <div className="bg-slate-900/80 border border-slate-800 hover:border-indigo-500/40 rounded-2xl p-5 space-y-2.5 transition-all duration-200 shadow-md">
              <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-400/30 flex items-center justify-center text-indigo-400">
                <Target className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-sm text-white">Sales Performance</h3>
                <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                  Set sales targets, monitor team pacing, review salesperson-wise achievements, and log manager coaching action items.
                </p>
              </div>
            </div>
          </div>

          {/* Value Checklist */}
          <div className="space-y-2.5 pt-2 border-t border-slate-800/80">
            <div className="flex items-center space-x-2.5 text-xs text-slate-300">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                <strong className="text-white">Browser-Only Demo Sandbox</strong> — Test every feature instantly with zero database usage.
              </span>
            </div>
            <div className="flex items-center space-x-2.5 text-xs text-slate-300">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                <strong className="text-white">Admin-Approved Workspaces</strong> — Protected database access verified by Super Admin.
              </span>
            </div>
            <div className="flex items-center space-x-2.5 text-xs text-slate-300">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                <strong className="text-white">Seamless 1-Click Workspace Switch</strong> — Move between CRM pipeline and target dashboards.
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <span className="text-[11px] text-slate-400 font-semibold">
              KRGONE Business Consulting & Technologies · Built for Business Founders & Sales Teams
            </span>
            <button
              type="button"
              onClick={() => navigate('/product-deck')}
              className="px-3.5 py-2 bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-white rounded-xl text-xs font-semibold flex items-center space-x-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Presentation className="w-4 h-4 text-blue-400" />
              <span>View Product Deck</span>
            </button>
          </div>
        </div>

        {/* Right Column: 3-Option Login Card */}
        <div className="lg:col-span-5 flex justify-center order-1 lg:order-2">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-100">
            {/* Header Branding */}
            <div className="bg-slate-950 px-7 py-6 text-center border-b border-slate-800">
              <div className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-blue-600 text-white mb-2.5 shadow-lg shadow-blue-500/20">
                <Compass className="w-6 h-6" />
              </div>
              <h2 className="text-2xl font-black text-white tracking-tight">KRG ONE PMS</h2>
              <p className="text-xs font-bold text-blue-400 mt-0.5 uppercase tracking-wider">
                Your Intelligent Sales Assistant
              </p>
            </div>

            {/* Form Container */}
            <div className="p-6 sm:p-7">
              {/* 3-Option Mode Selector */}
              <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl mb-5" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'demo'}
                  onClick={() => switchMode('demo')}
                  className={`py-2 px-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    mode === 'demo'
                      ? 'bg-white text-emerald-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Live Demo
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'signin'}
                  onClick={() => switchMode('signin')}
                  className={`py-2 px-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    mode === 'signin'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'request'}
                  onClick={() => switchMode('request')}
                  className={`py-2 px-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    mode === 'request'
                      ? 'bg-white text-blue-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Request Access
                </button>
              </div>

              {/* Error Banner */}
              {error && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-start space-x-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {/* Pending Approval Banner */}
              {pendingNotice && (
                <div className="mb-4 p-3.5 bg-amber-50 border border-amber-200 text-amber-900 text-xs rounded-xl flex items-start space-x-2.5">
                  <Clock className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-amber-950">Pending Admin Approval</p>
                    <p className="mt-0.5 leading-relaxed">{pendingNotice}</p>
                  </div>
                </div>
              )}

              {/* Password Reset Feedback */}
              {resetMessage && (
                <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-start space-x-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                  <span>{resetMessage}</span>
                </div>
              )}

              {/* OPTION 1: LIVE DEMO SANDBOX */}
              {mode === 'demo' && (
                <div className="space-y-4">
                  <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-2">
                    <div className="flex items-center space-x-2 text-emerald-900 font-bold text-xs">
                      <Play className="w-4 h-4 text-emerald-600" />
                      <span>Local Browser Sandbox — Zero Database Usage</span>
                    </div>
                    <p className="text-xs text-emerald-800 leading-relaxed">
                      Explore the full Lead CRM, Category Directory, WhatsApp & Email Outreach, and Sales Performance dashboards using sample data stored only in your browser.
                    </p>
                  </div>

                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 font-semibold">Demo Email</span>
                      <span className="font-mono font-bold text-slate-800">{DEMO_CREDENTIALS.email}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 font-semibold">Demo Password</span>
                      <span className="font-mono font-bold text-slate-800">{DEMO_CREDENTIALS.password}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleLaunchDemo}
                    className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm rounded-xl shadow-md shadow-emerald-500/20 transition-all flex items-center justify-center space-x-2 cursor-pointer"
                  >
                    <Play className="w-4 h-4" />
                    <span>Launch Live Demo</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <p className="text-[11px] text-center text-slate-500">
                    Need your own company workspace?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('request')}
                      className="text-blue-600 font-semibold hover:underline cursor-pointer"
                    >
                      Request an approved account
                    </button>
                  </p>
                </div>
              )}

              {/* OPTION 2: SIGN IN (with Forgot Password) */}
              {mode === 'signin' && !showForgotPassword && (
                <div className="space-y-4">
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="name@company.com"
                          className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-xs font-semibold text-slate-700">Password</label>
                        <button
                          type="button"
                          onClick={() => {
                            setShowForgotPassword(true);
                            setResetEmail(email);
                            setError('');
                            setResetMessage('');
                          }}
                          className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
                        >
                          Forgot Password?
                        </button>
                      </div>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                        <input
                          type="password"
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-xl shadow-md shadow-blue-500/20 transition-all flex items-center justify-center space-x-2 cursor-pointer disabled:opacity-50"
                    >
                      <span>{loading ? 'Signing In...' : 'Sign In'}</span>
                      {!loading && <ArrowRight className="w-4 h-4" />}
                    </button>
                  </form>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-slate-500">Just exploring?</span>
                    <button
                      type="button"
                      onClick={handleLaunchDemo}
                      className="text-emerald-700 font-semibold hover:underline flex items-center space-x-1 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Try Live Demo</span>
                    </button>
                  </div>
                </div>
              )}

              {/* FORGOT PASSWORD VIEW */}
              {mode === 'signin' && showForgotPassword && (
                <form onSubmit={handlePasswordReset} className="space-y-4">
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600 flex items-start space-x-2">
                    <KeyRound className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                    <span>Enter your registered email address and we will send you a password reset link.</span>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Registered Email</label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                      <input
                        type="email"
                        required
                        value={resetEmail}
                        onChange={(e) => setResetEmail(e.target.value)}
                        placeholder="name@company.com"
                        className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
                      />
                    </div>
                  </div>

                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowForgotPassword(false);
                        setError('');
                      }}
                      className="flex-1 py-2.5 px-3 border border-slate-200 text-slate-700 font-semibold text-xs rounded-xl hover:bg-slate-50 cursor-pointer"
                    >
                      Back to Sign In
                    </button>
                    <button
                      type="submit"
                      disabled={loading}
                      className="flex-1 py-2.5 px-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-xl shadow-sm cursor-pointer disabled:opacity-50"
                    >
                      {loading ? 'Sending...' : 'Send Reset Link'}
                    </button>
                  </div>
                </form>
              )}

              {/* OPTION 3: REQUEST ACCOUNT (ADMIN-APPROVED) */}
              {mode === 'request' && requestSuccess && (
                <div className="space-y-4">
                  <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl space-y-2.5">
                    <div className="flex items-center space-x-2 text-amber-900 font-bold text-sm">
                      <Clock className="w-5 h-5 text-amber-600 shrink-0" />
                      <span>Account Request Submitted</span>
                    </div>
                    <p className="text-xs text-amber-900 leading-relaxed">
                      Thank you, <strong>{requestSuccess.name}</strong>. Your access request for{' '}
                      <strong>{requestSuccess.company}</strong> ({requestSuccess.email}) has been sent to the Super Admin ({SUPER_ADMIN_EMAIL}).
                    </p>
                    <p className="text-[11px] text-amber-800 leading-relaxed">
                      Your account remains locked until approved. Once approved, you can sign in using your email and password.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => switchMode('signin')}
                      className="py-2.5 px-3 border border-slate-200 text-slate-700 font-semibold text-xs rounded-xl hover:bg-slate-50 cursor-pointer"
                    >
                      Go to Sign In
                    </button>
                    <button
                      type="button"
                      onClick={handleLaunchDemo}
                      className="py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl flex items-center justify-center space-x-1.5 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Try Live Demo</span>
                    </button>
                  </div>
                </div>
              )}

              {mode === 'request' && !requestSuccess && (
                <form onSubmit={handleSubmit} className="space-y-3.5">
                  <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-xl flex items-start space-x-2 text-[11px] text-blue-900 leading-relaxed">
                    <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                    <span>
                      New accounts require <strong>Super Admin approval</strong> before accessing the database.
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Rahul Sharma"
                        className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Company / Workspace Name</label>
                    <div className="relative">
                      <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                      <input
                        type="text"
                        required
                        value={requestedCompany}
                        onChange={(e) => setRequestedCompany(e.target.value)}
                        placeholder="e.g. Kriyan Motors Pvt Ltd"
                        className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Work Email</label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="name@company.com"
                          className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Requested Role</label>
                      <div className="relative">
                        <Briefcase className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                        <select
                          value={requestedRole}
                          onChange={(e) => setRequestedRole(e.target.value as any)}
                          className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
                        >
                          <option value="Manager">Manager</option>
                          <option value="Salesperson">Salesperson</option>
                          <option value="Telecaller">Telecaller</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Min 6 characters"
                        className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-xl shadow-md shadow-blue-500/20 transition-all flex items-center justify-center space-x-2 mt-2 cursor-pointer disabled:opacity-50"
                  >
                    <span>{loading ? 'Submitting Request...' : 'Submit Account Request'}</span>
                    {!loading && <ArrowRight className="w-4 h-4" />}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
