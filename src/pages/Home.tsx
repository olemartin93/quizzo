import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { Logo } from '../components/Logo.tsx';
import { Button } from '../components/Button.tsx';
import { AudioControls } from '../components/AudioControls.tsx';
import { AnswerIcon } from '../components/AnswerIcon.tsx';

export function Home() {
  const navigate = useNavigate();
  const [pin, setPin] = useState('');

  function join(event: FormEvent) {
    event.preventDefault();
    navigate(pin ? `/play?pin=${pin}` : '/play');
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col items-center px-4 pb-12">
      <div className="flex w-full justify-end py-5">
        <AudioControls />
      </div>

      <div className="mt-4 flex flex-col items-center text-center sm:mt-10">
        <div className="mb-4 flex gap-2" aria-hidden>
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="animate-float" style={{ animationDelay: `${i * 0.3}s` }}>
              <AnswerIcon index={i} className="size-9 opacity-90" />
            </span>
          ))}
        </div>
        <Logo size="xl" linked={false} />
        <p className="mt-4 max-w-xl text-lg text-white/70 sm:text-xl">
          Live quiz battles for your crew. Put the questions on the big screen, everyone plays on their phone —
          fastest right answers win.
        </p>
      </div>

      <form onSubmit={join} className="glass mt-10 flex w-full max-w-md flex-col gap-3 rounded-3xl p-5 sm:flex-row">
        <label className="sr-only" htmlFor="home-pin">
          Game PIN
        </label>
        <input
          id="home-pin"
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
          inputMode="numeric"
          autoComplete="off"
          placeholder="Game PIN"
          className="min-w-0 flex-1 rounded-2xl bg-white px-5 py-3 text-center font-display text-2xl font-black tracking-[0.3em] text-night-900 placeholder:tracking-normal placeholder:text-slate-400"
        />
        <Button type="submit" size="lg">
          Join 🚀
        </Button>
      </form>

      <div className="mt-10 grid w-full gap-4 sm:grid-cols-2">
        <HomeCard to="/host" emoji="📺" title="Host a game" text="Pick a quiz and put it on the big screen." accent="from-brand-500/30" />
        <HomeCard to="/quizzes" emoji="✏️" title="Create quizzes" text="Build, import and share your own question sets." accent="from-accent-500/30" />
      </div>

      <section className="mt-14 grid w-full gap-4 text-center sm:grid-cols-3" aria-label="How it works">
        {[
          ['1', 'Host', 'Open a quiz on a laptop or TV. A game PIN and QR code appear.'],
          ['2', 'Join', 'Players scan the code or enter the PIN on any phone — no app or account.'],
          ['3', 'Play', 'Answer fast! Points depend on speed, with bonuses for answer streaks.'],
        ].map(([n, title, text]) => (
          <div key={n} className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
            <div className="mx-auto mb-2 grid size-10 place-items-center rounded-full bg-white/10 font-display text-xl font-black">{n}</div>
            <h3 className="text-xl font-black">{title}</h3>
            <p className="mt-1 text-white/60">{text}</p>
          </div>
        ))}
      </section>

      <footer className="mt-12 text-center text-sm text-white/40">
        Runs entirely in your browser · players connect peer-to-peer · quizzes stay on your device
      </footer>
    </div>
  );
}

function HomeCard({ to, emoji, title, text, accent }: { to: string; emoji: string; title: string; text: string; accent: string }) {
  return (
    <Link
      to={to}
      className={`group glass flex items-center gap-5 rounded-3xl bg-gradient-to-br ${accent} to-transparent p-6 transition hover:-translate-y-1 hover:border-white/30`}
    >
      <span className="text-5xl transition group-hover:scale-110">{emoji}</span>
      <span>
        <span className="block font-display text-2xl font-black">{title}</span>
        <span className="text-white/65">{text}</span>
      </span>
    </Link>
  );
}
