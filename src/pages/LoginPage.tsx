import React, { useEffect, useState } from 'react';
import { ThemeToggle } from '../components/Common/ThemeToggle';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Leaf,
  Lock,
  Mail,
  Recycle,
  Shield,
  Sparkles,
  Sprout,
  User,
  UserPlus,
} from 'lucide-react';
import { useDatabase } from '../store/databaseStore';
import { SCREEN_DEFINITIONS } from '../types/database';
import * as ops from '../store/databaseOperations';

const ECO_QUOTES = [
  {
    quote:
      'Reciclar não é apenas separar resíduos: é transformar o hoje em um futuro mais limpo, digno e sustentável para toda a nossa região.',
    tag: 'Propósito & Sustentabilidade',
  },
  {
    quote:
      'Cada quilo de material recuperado poupa recursos da natureza, gera trabalho e constrói uma vida melhor para as próximas gerações.',
    tag: 'Economia Circular',
  },
  {
    quote:
      'Pequenas atitudes diárias no pátio e na coleta geram grandes transformações no ecossistema do Agreste.',
    tag: 'Impacto no Agreste',
  },
  {
    quote:
      'Quando cuidamos do que descartamos, devolvemos fôlego às matas, às águas e à qualidade de vida da comunidade.',
    tag: 'Vida Melhor',
  },
];

export const LoginPage: React.FC = () => {
  const { db, login, register } = useDatabase();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [nomeCompleto, setNomeCompleto] = useState('');
  const [cpf, setCpf] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [quoteIndex, setQuoteIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setQuoteIndex((prev) => (prev + 1) % ECO_QUOTES.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, []);

  const redirectAfterAuth = (idCargo: number | null) => {
    const perms = ops.getPermissionsForCargo(db, idCargo);
    const firstScreen = SCREEN_DEFINITIONS.find((s) => perms[s.key]?.podeVisualizar);
    navigate(firstScreen?.path ?? '/acesso-restrito', { replace: true });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      if (mode === 'login') {
        const session = login(email, senha);
        redirectAfterAuth(session.idCargo);
      } else {
        const session = register({ nomeCompleto, cpf, email, senha });
        redirectAfterAuth(session.idCargo);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao autenticar.');
    }
  };

  const quickLogin = (demoEmail: string) => {
    setError(null);
    try {
      const session = login(demoEmail, '123');
      redirectAfterAuth(session.idCargo);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Conta demo indisponível.');
    }
  };

  const activeQuote = ECO_QUOTES[quoteIndex];

  return (
    <div className="nature-sky relative flex min-h-screen items-center justify-center overflow-hidden p-4">
      <div className="nature-scene" aria-hidden="true" />
      <div className="on-dark absolute right-4 top-4 z-20 rounded-xl bg-emerald-950/70 backdrop-blur-sm">
        <ThemeToggle />
      </div>
      <div className="relative z-10 grid w-full max-w-5xl overflow-hidden rounded-[2rem] border border-line-2 bg-modal/90 shadow-2xl shadow-emerald-950/30 backdrop-blur-md lg:grid-cols-12">
        {/* Left Nature Hero & Motivational Quotes */}
        <div className="on-dark relative flex flex-col justify-between overflow-hidden bg-gradient-to-b from-emerald-800 to-emerald-950 p-8 text-white lg:col-span-5">
          {/* Decorative SVG Leaf */}
          <svg
            aria-hidden="true"
            viewBox="0 0 200 200"
            className="pointer-events-none absolute -right-12 -top-10 h-52 w-52 text-emerald-400/10"
            fill="currentColor"
          >
            <path d="M170 25C105 28 45 75 30 155c40 10 108-5 140-75 10-22 8-42 0-55zm-95 98c18-24 44-45 72-56-26 20-48 44-63 72l-9-16z" />
          </svg>

          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 text-white shadow-lg shadow-emerald-950/50">
                <Recycle className="h-7 w-7" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h1 className="text-xl font-bold tracking-tight">ReciclAgreste</h1>
                  <Leaf className="h-4 w-4 text-emerald-400" />
                </div>
                <p className="text-xs font-medium text-emerald-300/90">
                  Reciclagem que transforma vidas
                </p>
              </div>
            </div>

            {/* Motivational Quote Card */}
            <div className="mt-7 rounded-2xl border border-emerald-400/20 bg-emerald-950/60 p-5 backdrop-blur-xs">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-ok/15 px-2.5 py-0.5 text-xs font-semibold text-ok">
                  <Sparkles className="h-3 w-3" />
                  {activeQuote.tag}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setQuoteIndex((prev) => (prev - 1 + ECO_QUOTES.length) % ECO_QUOTES.length)
                    }
                    className="rounded-lg p-1 text-ink-3 hover:bg-emerald-800/50 hover:text-ink"
                    aria-label="Frase anterior"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuoteIndex((prev) => (prev + 1) % ECO_QUOTES.length)}
                    className="rounded-lg p-1 text-ink-3 hover:bg-emerald-800/50 hover:text-ink"
                    aria-label="Próxima frase"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <blockquote className="mt-3 min-h-[72px] text-sm leading-relaxed text-emerald-50/95">
                “{activeQuote.quote}”
              </blockquote>

              <div className="mt-3 flex items-center gap-1.5">
                {ECO_QUOTES.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setQuoteIndex(idx)}
                    aria-label={`Selecionar frase ${idx + 1}`}
                    className={`h-1.5 rounded-full transition-all ${
                      idx === quoteIndex ? 'w-6 bg-emerald-400' : 'w-2 bg-emerald-700'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Demo Quick Access */}
          <div className="mt-7 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-300/75">
              <Shield className="h-3.5 w-3.5 text-emerald-400" />
              Acesso Rápido (Apresentação · Senha: 123)
            </div>
            {[
              {
                label: 'Administrador Geral',
                role: 'Acesso completo + Permissões + Financeiro',
                email: 'admin@reciclagreste.com.br',
              },
              {
                label: 'Operador de Coleta',
                role: 'Clientes + Ordens de Serviço',
                email: 'operador@reciclagreste.com.br',
              },
              {
                label: 'Analista Financeiro',
                role: 'Dashboard + Clientes (Só Visualizar)',
                email: 'financeiro@reciclagreste.com.br',
              },
              {
                label: 'Motorista',
                role: 'Área do Motorista (OS sem valores em R$)',
                email: 'motorista@reciclagreste.com.br',
              },
            ].map((demo) => (
              <button
                key={demo.email}
                type="button"
                onClick={() => quickLogin(demo.email)}
                className="flex w-full items-center justify-between rounded-xl border border-emerald-700/40 bg-emerald-900/35 px-3.5 py-2.5 text-left transition hover:border-emerald-400/60 hover:bg-emerald-900/65"
              >
                <div>
                  <div className="text-xs font-semibold text-ink">{demo.label}</div>
                  <div className="text-xs text-ink-3">{demo.role}</div>
                </div>
                <ArrowRight className="h-4 w-4 text-emerald-400" />
              </button>
            ))}
          </div>
        </div>

        {/* Right Form */}
        <div className="p-8 lg:col-span-7 lg:p-10">
          <div className="mb-6 flex items-center justify-between">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1 text-xs font-semibold text-ok ring-1 ring-emerald-200/70">
              <Sprout className="h-3.5 w-3.5 text-ok" />
              Portal Operacional Sustentável
            </div>
          </div>

          <div className="mb-6 flex rounded-xl bg-sunk p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold transition ${
                mode === 'login'
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-2 hover:text-ink'
              }`}
            >
              <Lock className="h-4 w-4" />
              Entrar
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold transition ${
                mode === 'register'
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-2 hover:text-ink'
              }`}
            >
              <UserPlus className="h-4 w-4" />
              Criar Conta
            </button>
          </div>

          <h2 className="text-2xl font-bold text-ink">
            {mode === 'login' ? 'Bem-vindo de volta' : 'Junte-se à operação'}
          </h2>
          <p className="mt-1 text-sm text-ink-2">
            {mode === 'login'
              ? 'Informe suas credenciais para acompanhar coletas, materiais e resultados.'
              : 'Novas contas iniciam como Operador de Coleta (ajustável pelo Administrador).'}
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink">
                    Nome Completo *
                  </label>
                  <div className="relative">
                    <User className="absolute left-3 top-2.5 h-4 w-4 text-emerald-600/60" />
                    <input
                      type="text"
                      required
                      value={nomeCompleto}
                      onChange={(e) => setNomeCompleto(e.target.value)}
                      placeholder="Ex.: Lucas Ferreira Silva"
                      className="w-full rounded-xl border border-line-2 bg-surface py-2.5 pl-9 pr-3 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/15"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink">CPF *</label>
                  <input
                    type="text"
                    required
                    value={cpf}
                    onChange={(e) => setCpf(e.target.value)}
                    placeholder="Somente números (11 dígitos)"
                    className="w-full rounded-xl border border-line-2 bg-surface px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/15"
                  />
                </div>
              </>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">E-mail *</label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 h-4 w-4 text-emerald-600/60" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="usuario@reciclagreste.com.br"
                  className="w-full rounded-xl border border-line-2 bg-surface py-2.5 pl-9 pr-3 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/15"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Senha *</label>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 h-4 w-4 text-emerald-600/60" />
                <input
                  type="password"
                  required
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-line-2 bg-surface py-2.5 pl-9 pr-3 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/15"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-bad/30 bg-bad/10 px-3.5 py-2.5 text-sm text-bad">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-3 text-sm font-semibold text-white shadow-md shadow-emerald-600/20 transition hover:from-emerald-700 hover:to-teal-700"
            >
              {mode === 'login' ? 'Entrar no Sistema' : 'Criar Conta e Acessar'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
