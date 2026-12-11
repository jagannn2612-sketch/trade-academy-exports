import { useEffect, useState } from 'react';
import { Play, Pause, SkipBack, SkipForward, Ship, GraduationCap, Palette, ShieldCheck } from 'lucide-react';

const DEMO_STEPS = [
  {
    id: 1,
    badge: 'Step 1 of 4 • Member Gate',
    title: 'Verified Sign-Up Before Entry',
    description:
      'Every student and international buyer creates an account before entering the platform, keeping your training & trade resources organized.',
    icon: GraduationCap,
    highlights: ['Common sign-up & login gate', 'Saved user profile & preferences', 'Instant access to demo & catalog'],
    accent: '#2563eb',
  },
  {
    id: 2,
    badge: 'Step 2 of 4 • Export & Import Hub',
    title: 'Learn & Source in One Place',
    description:
      'Combine structured export-import lessons (HS codes, Incoterms, customs) with ready-to-ship wholesale product lots.',
    icon: Ship,
    highlights: ['Export-Import Masterclasses', 'Customs & Freight Documentation', 'Verified Wholesale Lots'],
    accent: '#059669',
  },
  {
    id: 3,
    badge: 'Step 3 of 4 • Custom-Themed Catalog',
    title: 'Catalog Styled Your Way',
    description:
      'Users can switch between Ocean Trade, Midnight Executive, Warm Classic, and Emerald Minimal themes—saved automatically.',
    icon: Palette,
    highlights: ['4 built-in catalog themes', 'Live search & category filters', 'Per-user theme persistence'],
    accent: '#b45309',
  },
  {
    id: 4,
    badge: 'Step 4 of 4 • Private Admin',
    title: '2FA-Protected Admin Control',
    description:
      'Your admin dashboard is locked behind role-based access control and TOTP 2FA so only you can manage catalog items and users.',
    icon: ShieldCheck,
    highlights: ['TOTP Authenticator 2FA', 'Add, edit & remove catalog items', 'Private user & trade oversight'],
    accent: '#7c3aed',
  },
];

export default function DemoUnit() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % DEMO_STEPS.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [playing]);

  const step = DEMO_STEPS[activeIndex];
  const Icon = step.icon;

  return (
    <section className="demo-unit">
      <div className="demo-header">
        <div>
          <span className="demo-pill">Interactive Demo Walkthrough</span>
          <h2>How TradeAcademy &amp; Global Exports Works</h2>
        </div>
        <div className="demo-controls">
          <button
            type="button"
            className="icon-btn"
            aria-label="Previous step"
            onClick={() => setActiveIndex((prev) => (prev - 1 + DEMO_STEPS.length) % DEMO_STEPS.length)}
          >
            <SkipBack size={16} />
          </button>
          <button
            type="button"
            className="icon-btn primary"
            aria-label={playing ? 'Pause walkthrough' : 'Play walkthrough'}
            onClick={() => setPlaying((p) => !p)}
          >
            {playing ? <Pause size={16} /> : <Play size={16} />}
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label="Next step"
            onClick={() => setActiveIndex((prev) => (prev + 1) % DEMO_STEPS.length)}
          >
            <SkipForward size={16} />
          </button>
        </div>
      </div>

      <div className="demo-stage" style={{ borderColor: step.accent }}>
        <div className="demo-visual" style={{ background: `${step.accent}15`, color: step.accent }}>
          <Icon size={44} />
        </div>
        <div className="demo-content">
          <span className="demo-step-badge" style={{ color: step.accent }}>
            {step.badge}
          </span>
          <h3>{step.title}</h3>
          <p>{step.description}</p>
          <ul className="demo-highlights">
            {step.highlights.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="demo-progress">
        {DEMO_STEPS.map((s, idx) => (
          <button
            key={s.id}
            type="button"
            className={`progress-dot ${idx === activeIndex ? 'active' : ''}`}
            onClick={() => {
              setActiveIndex(idx);
              setPlaying(false);
            }}
          >
            <span className="dot-label">{s.title}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
