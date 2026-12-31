import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, CheckCircle2, Sparkles, X } from 'lucide-react';
import { calculateRiceScore } from '../../utils/warMapDate';

interface RiceTutorialModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const REACH_PRESETS = [
  { value: 50, label: '50', hint: 'Small' },
  { value: 250, label: '250', hint: 'Medium' },
  { value: 500, label: '500', hint: 'Big' },
  { value: 1000, label: '1,000', hint: 'Huge' },
] as const;

const IMPACT_PRESETS = [
  { value: 0.5, label: '0.5', hint: 'Tiny' },
  { value: 1, label: '1', hint: 'Nice' },
  { value: 2, label: '2', hint: 'Big' },
  { value: 3, label: '3', hint: 'Massive' },
] as const;

const CONF_PRESETS = [
  { value: 50, label: '50%', hint: 'Guess' },
  { value: 80, label: '80%', hint: 'Pretty sure' },
  { value: 100, label: '100%', hint: 'Certain' },
] as const;

const EFFORT_PRESETS = [
  { value: 0.5, label: '0.5w', hint: 'Few days' },
  { value: 1, label: '1w', hint: '1 week' },
  { value: 2, label: '2w', hint: '2 weeks' },
  { value: 4, label: '4w', hint: '1 month' },
] as const;

function getVerdict(score: number): string {
  if (score >= 500) return 'Fast, high-reward win — do this FIRST.';
  if (score >= 200) return 'Strong project — schedule it soon.';
  if (score >= 80) return 'Decent idea — do it after faster wins.';
  return 'High effort for the payoff — save for later or skip.';
}

export function RiceTutorialModal({ isOpen, onClose }: RiceTutorialModalProps) {
  const [reach, setReach] = useState<number>(500);
  const [impact, setImpact] = useState<number>(2);
  const [confidence, setConfidence] = useState<number>(80);
  const [effort, setEffort] = useState<number>(1);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const liveScore = calculateRiceScore(reach, impact, confidence, effort);

  return createPortal(
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rice-tutorial-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card wm-tutorial-modal apple-scroll">
        <div className="modal-header">
          <div>
            <h2 id="rice-tutorial-title" className="modal-title">
              RICE in 30 Seconds
            </h2>
            <p className="wm-tutorial-lead">
              Too many ideas, not enough time? RICE is a simple tie-breaker: put in 4 rough numbers per project, and <strong>the biggest score wins</strong>.
            </p>
          </div>
          <button
            type="button"
            className="glass-pill-btn is-icon"
            aria-label="Close tutorial"
            onClick={onClose}
          >
            <X size={15} />
          </button>
        </div>

        {/* Interactive Playground — click any pill to feel how the score reacts */}
        <div className="wm-tut-playground">
          <div className="wm-tut-play-head">
            <span className="wm-eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Sparkles size={11} />
              Try Clicking Any Number
            </span>
            <span className="wm-tut-note">Scores aren&apos;t out of 100 — just compare projects against each other</span>
          </div>

          <div className="wm-tut-sliders">
            <div className="wm-tut-row">
              <div className="wm-tut-row-label">
                <strong>R · Reach</strong>
                <span>How many people / results it touches</span>
              </div>
              <div className="wm-tut-pills">
                {REACH_PRESETS.map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    className={`wm-tut-pill tabular ${reach === p.value ? 'is-active' : ''}`}
                    onClick={() => setReach(p.value)}
                  >
                    <span>{p.label}</span>
                    <small>{p.hint}</small>
                  </button>
                ))}
              </div>
            </div>

            <div className="wm-tut-row">
              <div className="wm-tut-row-label">
                <strong>I · Impact</strong>
                <span>How big the win feels if it works</span>
              </div>
              <div className="wm-tut-pills">
                {IMPACT_PRESETS.map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    className={`wm-tut-pill tabular ${impact === p.value ? 'is-active' : ''}`}
                    onClick={() => setImpact(p.value)}
                  >
                    <span>{p.label}</span>
                    <small>{p.hint}</small>
                  </button>
                ))}
              </div>
            </div>

            <div className="wm-tut-row">
              <div className="wm-tut-row-label">
                <strong>C · Confidence</strong>
                <span>How sure you are it&apos;ll actually work</span>
              </div>
              <div className="wm-tut-pills">
                {CONF_PRESETS.map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    className={`wm-tut-pill tabular ${confidence === p.value ? 'is-active' : ''}`}
                    onClick={() => setConfidence(p.value)}
                  >
                    <span>{p.label}</span>
                    <small>{p.hint}</small>
                  </button>
                ))}
              </div>
            </div>

            <div className="wm-tut-row">
              <div className="wm-tut-row-label">
                <strong>E · Effort</strong>
                <span>Weeks to finish (less time = bigger score!)</span>
              </div>
              <div className="wm-tut-pills">
                {EFFORT_PRESETS.map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    className={`wm-tut-pill tabular ${effort === p.value ? 'is-active' : ''}`}
                    onClick={() => setEffort(p.value)}
                  >
                    <span>{p.label}</span>
                    <small>{p.hint}</small>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="wm-tut-result">
            <div className="wm-tut-result-math tabular">
              <span>({reach.toLocaleString()} × {impact} × {confidence}%) ÷ {effort}w</span>
              <ArrowRight size={13} />
              <span className="wm-rice-score">{liveScore.toFixed(1)}</span>
            </div>
            <div className="wm-tut-verdict">{getVerdict(liveScore)}</div>
          </div>
        </div>

        {/* Real Side-by-Side Comparison */}
        <div className="wm-tut-compare">
          <div className="wm-tut-compare-card is-winner">
            <div className="wm-tut-compare-top">
              <span className="wm-tut-winner-tag">
                <CheckCircle2 size={12} />
                Do First
              </span>
              <span className="wm-rice-score tabular">900.0</span>
            </div>
            <div className="wm-tut-compare-title">Quick High-Impact Win</div>
            <div className="wm-tut-compare-meta tabular">
              Reach 500 · Impact 2 · 90% sure · <strong>1 week</strong>
            </div>
          </div>

          <div className="wm-tut-compare-card">
            <div className="wm-tut-compare-top">
              <span className="wm-eyebrow">Do Later</span>
              <span className="wm-tut-muted-score tabular">150.0</span>
            </div>
            <div className="wm-tut-compare-title">Massive 2-Month Overhaul</div>
            <div className="wm-tut-compare-meta tabular">
              Reach 500 · Impact 3 · 80% sure · <strong>8 weeks</strong>
            </div>
          </div>
        </div>

        {/* Dead-simple 3-step guide */}
        <div className="wm-tut-steps-bar">
          <div className="wm-tut-step">
            <span className="wm-tut-step-num">1</span>
            <span>Add your projects &amp; rough numbers</span>
          </div>
          <div className="wm-tut-step">
            <span className="wm-tut-step-num">2</span>
            <span>Click <strong>Sort by RICE ↓</strong> (#1 jumps to top)</span>
          </div>
          <div className="wm-tut-step">
            <span className="wm-tut-step-num">3</span>
            <span>Pick dates &amp; click <strong>Map →</strong> to schedule it</span>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button type="button" className="wm-pill-btn is-primary" onClick={onClose}>
            Got it, let&apos;s prioritize
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
