import React, { useState } from 'react';
import {
  Printer,
  ArrowRight,
  Layers,
  Calculator,
  FileSpreadsheet,
  Users,
  Building2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  User as UserIcon,
} from 'lucide-react';
import { loginWithGoogle } from '../lib/firebase';
import { useWorkspace } from '../context/WorkspaceContext';
import { ThemeToggle } from './ThemeToggle';

export const AuthScreen: React.FC = () => {
  const { loginWithPassword, registerWithPassword } = useWorkspace();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [signingInGoogle, setSigningInGoogle] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (mode === 'register') {
      if (name.trim().length < 2) {
        setErrorMsg('Nama pemilik/pengguna minimal 2 karakter.');
        return;
      }
      if (password.length < 6) {
        setErrorMsg('Kata sandi minimal 6 karakter.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Konfirmasi kata sandi tidak cocok.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await loginWithPassword(email, password);
      } else {
        await registerWithPassword(name, email, password);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memproses autentikasi. Silakan coba lagi.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg('');
    setSigningInGoogle(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk dengan Google.';
      if (!msg.includes('popup-closed-by-user')) {
        setErrorMsg('Gagal masuk dengan Google. Pastikan popup browser tidak diblokir lalu coba lagi.');
      }
    } finally {
      setSigningInGoogle(false);
    }
  };

  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    setErrorMsg('');
  };

  const capabilities = [
    {
      icon: FileSpreadsheet,
      title: 'Omset 1 Bln – 5 Thn & Profit Bersih',
      desc: 'Pantau akumulasi omset lintas periode dan profit bersih per bulan setelah bahan baku, gaji, dan biaya lain-lain.',
    },
    {
      icon: Calculator,
      title: 'Kalkulator HPP Custom & Katalog',
      desc: 'Hitung modal kaos polos, sablon/DTF, upah pekerja, dan listrik — lalu isi otomatis saat mencatat order baru.',
    },
    {
      icon: Users,
      title: 'Gaji Harian/Borongan & Slip Gaji',
      desc: 'Catat pekerjaan karyawan yang mudah diedit dan cetak slip gaji lengkap dengan logo & alamat usaha.',
    },
    {
      icon: Building2,
      title: 'White-Label & Multi Perangkat',
      desc: 'Ubah nama toko, logo, alamat, dan rekening sendiri. Data terisolasi aman per akun.',
    },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col">
      <header className="w-full border-b border-[var(--border-subtle)]">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <div className="w-8 h-8 rounded-lg bg-sky-500 text-slate-950 flex items-center justify-center">
              <Printer className="w-4 h-4" />
            </div>
            <span className="text-base font-bold tracking-tight text-[var(--text-primary)]">CetakKas</span>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden md:flex items-center gap-6 text-sm text-[var(--text-secondary)]">
              <span>Keuangan Percetakan & Sablon</span>
              <span aria-hidden="true">·</span>
              <span>Akses Online PC & HP</span>
              <span aria-hidden="true">·</span>
              <span>Kustomisasi White-Label</span>
            </div>
            <ThemeToggle compact />
          </div>
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={signingInGoogle || submitting}
            className="px-4 py-2 min-h-[40px] rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {signingInGoogle ? 'Menghubungkan...' : 'Masuk Google'}
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center">
        <div className="max-w-6xl mx-auto w-full px-6 py-10 lg:py-14 grid lg:grid-cols-12 gap-10 items-start">
          {/* Left Column: Value Proposition & Capabilities */}
          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-4">
              <p className="text-xs font-medium text-sky-400 tracking-wide">
                Sistem Keuangan Bengkel Cetak & Sablon
              </p>
              <h1 className="text-3xl sm:text-4xl font-extrabold leading-[1.15] tracking-tight text-[var(--text-primary)] [text-wrap:balance]">
                Catat omset, HPP custom, stok, dan gaji karyawan dalam satu ruang kerja.
              </h1>
              <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed max-w-xl">
                Dirancang khusus untuk usaha percetakan digital dan sablon manual/DTF. Kelola nota
                order, buku kas, stok bahan, dan slip gaji dengan identitas toko Anda sendiri.
              </p>
            </div>

            <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[var(--text-secondary)]">
              <span className="inline-flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-sky-400" />
                Divisi Percetakan & Sablon
              </span>
              <span aria-hidden="true">·</span>
              <span>Nota A4 & Thermal 80mm</span>
              <span aria-hidden="true">·</span>
              <span>Slip Gaji Berlogo Toko</span>
            </div>

            <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl divide-y divide-[var(--border-subtle)]">
              {capabilities.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="p-4 flex items-start gap-3.5">
                    <div className="w-9 h-9 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] flex items-center justify-center text-sky-400 shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="space-y-0.5">
                      <h2 className="text-xs sm:text-sm font-semibold text-[var(--text-primary)]">{item.title}</h2>
                      <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Column: Login & Registration Card */}
          <div className="lg:col-span-6 lg:pl-4">
            <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-6 sm:p-7 space-y-5 shadow-2xl">
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-[var(--text-primary)]">
                  {mode === 'login' ? 'Masuk ke Akun Toko' : 'Daftar Akun Toko Baru'}
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  {mode === 'login'
                    ? 'Masuk menggunakan email/username dan kata sandi, atau akun Google Anda.'
                    : 'Buat akun baru untuk mengelola order, kas, stok, dan gaji usaha Anda.'}
                </p>
              </div>

              {/* Mode Switcher */}
              <div className="grid grid-cols-2 p-1 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    mode === 'login'
                      ? 'bg-[var(--bg-surface-hover)] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Masuk
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    mode === 'register'
                      ? 'bg-[var(--bg-surface-hover)] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Daftar Akun
                </button>
              </div>

              <form onSubmit={handlePasswordSubmit} className="space-y-4">
                {mode === 'register' && (
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                      Nama Pemilik / Pengguna *
                    </label>
                    <div className="relative">
                      <UserIcon className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={80}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Contoh: Budi Santoso"
                        className="w-full min-h-[44px] pl-10 pr-3.5 py-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-sky-500"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                    Email atau Username *
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      required
                      autoComplete="username"
                      maxLength={120}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="contoh@toko.com atau kasir1"
                      className="w-full min-h-[44px] pl-10 pr-3.5 py-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-sky-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                    Kata Sandi *
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      maxLength={128}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimal 6 karakter"
                      className="w-full min-h-[44px] pl-10 pr-11 py-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-sky-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {mode === 'register' && (
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                      Konfirmasi Kata Sandi *
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        maxLength={128}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Ulangi kata sandi"
                        className="w-full min-h-[44px] pl-10 pr-3.5 py-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-sky-500"
                      />
                    </div>
                  </div>
                )}

                {errorMsg && (
                  <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-300 text-xs leading-relaxed">
                    {errorMsg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || signingInGoogle}
                  className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {submitting
                    ? mode === 'login'
                      ? 'Memverifikasi...'
                      : 'Mendaftarkan Akun...'
                    : mode === 'login'
                      ? 'Masuk ke Ruang Kerja'
                      : 'Buat Akun & Masuk'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-[var(--border-subtle)]" />
                <span className="shrink mx-3 text-[11px] text-[var(--text-muted)]">atau</span>
                <div className="flex-grow border-t border-[var(--border-subtle)]" />
              </div>

              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={signingInGoogle || submitting}
                className="w-full min-h-[44px] px-5 py-2.5 rounded-xl bg-[var(--bg-canvas)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-subtle)] disabled:opacity-60 text-[var(--text-primary)] font-semibold text-xs inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.49-1.72 4.38-5.27 4.38-3.17 0-5.76-2.62-5.76-5.86s2.59-5.86 5.76-5.86c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.78 4.21 14.68 3.3 12.17 3.3 7.06 3.3 2.92 7.45 2.92 12.6s4.14 9.3 9.25 9.3c5.34 0 8.88-3.75 8.88-9.03 0-.61-.07-1.08-.15-1.77z"
                  />
                </svg>
                {signingInGoogle ? 'Membuka Akun Google...' : 'Masuk dengan Akun Google'}
              </button>

              <p className="text-[11px] text-[var(--text-muted)] text-center leading-relaxed">
                Setiap akun memiliki ruang kerja dan data toko yang terpisah serta terlindungi.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
