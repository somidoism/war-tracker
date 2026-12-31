import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Calculator, Clock, Flame, Target, Users, X } from 'lucide-react';

interface RiceTutorialModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function RiceTutorialModal({ isOpen, onClose }: RiceTutorialModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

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
              How RICE Prioritization Works
            </h2>
            <p className="wm-tutorial-lead">
              A simple scoring method so you stop guessing and always work on your highest-ROI project first.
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

        <div className="wm-tutorial-formula">
          <Calculator size={15} />
          <span className="tabular">
            <strong>RICE Score</strong> = (Reach × Impact × Confidence%) ÷ Effort
          </span>
        </div>

        <div className="wm-tutorial-grid">
          <div className="wm-tutorial-card">
            <div className="wm-tutorial-card-head">
              <span className="wm-tutorial-letter">R</span>
              <span className="wm-tutorial-name">Reach</span>
              <Users size={13} className="wm-tutorial-icon" />
            </div>
            <p className="wm-tutorial-desc">
              How many people, leads, or days this affects in a month or quarter.
            </p>
            <div className="wm-tutorial-scale">
              Example: <strong>1,200</strong> visitors, <strong>50</strong> clients, or <strong>365</strong> days of your year.
            </div>
          </div>

          <div className="wm-tutorial-card">
            <div className="wm-tutorial-card-head">
              <span className="wm-tutorial-letter">I</span>
              <span className="wm-tutorial-name">Impact</span>
              <Flame size={13} className="wm-tutorial-icon" />
            </div>
            <p className="wm-tutorial-desc">
              How big the win is when it hits. Pick a simple multiplier:
            </p>
            <div className="wm-tutorial-scale tabular">
              <strong>3</strong> Massive · <strong>2</strong> High · <strong>1</strong> Medium · <strong>0.5</strong> Low · <strong>0.25</strong> Tiny
            </div>
          </div>

          <div className="wm-tutorial-card">
            <div className="wm-tutorial-card-head">
              <span className="wm-tutorial-letter">C</span>
              <span className="wm-tutorial-name">Confidence %</span>
              <Target size={13} className="wm-tutorial-icon" />
            </div>
            <p className="wm-tutorial-desc">
              How sure you are your estimates are real — keeps wild guesses honest.
            </p>
            <div className="wm-tutorial-scale tabular">
              <strong>100%</strong> Proven · <strong>80%</strong> High · <strong>50%</strong> Gut bet
            </div>
          </div>

          <div className="wm-tutorial-card">
            <div className="wm-tutorial-card-head">
              <span className="wm-tutorial-letter">E</span>
              <span className="wm-tutorial-name">Effort</span>
              <Clock size={13} className="wm-tutorial-icon" />
            </div>
            <p className="wm-tutorial-desc">
              How many weeks (or work blocks) it takes to ship. Smaller effort = bigger score.
            </p>
            <div className="wm-tutorial-scale tabular">
              <strong>0.5</strong> Few days · <strong>1</strong> Week · <strong>4</strong> One month
            </div>
          </div>
        </div>

        <div className="wm-tutorial-example">
          <span className="wm-eyebrow">Quick Example</span>
          <p className="wm-tutorial-example-body tabular">
            Launching a landing page touches <strong>1,200</strong> people (Reach), has{' '}
            <strong>3</strong> Massive impact, you&apos;re <strong>90%</strong> confident, and it
            takes <strong>4</strong> weeks (Effort):
          </p>
          <div className="wm-tutorial-calc tabular">
            <span>(1,200 × 3 × 0.90) ÷ 4</span>
            <ArrowRight size={13} />
            <span className="wm-rice-score">810.0</span>
          </div>
        </div>

        <div className="wm-tutorial-steps">
          <span className="wm-eyebrow">How to Use It Here</span>
          <ol className="wm-tutorial-ol">
            <li>
              <strong>Dump your ideas:</strong> Click <strong>+ Add Project</strong> and fill in Reach, Impact, Conf %, and Effort.
            </li>
            <li>
              <strong>Rank them:</strong> Click <strong>Sort by RICE ↓</strong> — the highest score goes to the top as your #1 priority.
            </li>
            <li>
              <strong>Lock it onto your year:</strong> Pick a <strong>Start</strong> &amp; <strong>Finish</strong> date, then click <strong>Map →</strong> to paint it straight onto your Annual War Map.
            </li>
          </ol>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button type="button" className="wm-pill-btn is-primary" onClick={onClose}>
            Got it
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
