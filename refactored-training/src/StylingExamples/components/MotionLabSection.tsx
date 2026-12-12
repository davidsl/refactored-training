import React, { useState } from 'react';
import styles from '../StylingExamples.module.css';

type MotionLabSectionProps = {
  warmPalette: boolean;
  spinnerSpeed: number;
  onSpinnerSpeedChange: (nextValue: number) => void;
};

const motions = [
  { name: 'Ring', family: 'Rotational', title: 'Rotational loader', style: 'loaderRing', description: 'A familiar, continuous loop for moments worth waiting for.' },
  { name: 'Dots', family: 'Pulse', title: 'Pulse and bounce loader', style: 'loaderDots', children: 3, description: 'A gentle rhythm that brings a little life to the wait.' },
  { name: 'Bars', family: 'Linear', title: 'Linear wave loader', style: 'loaderBars', children: 4, description: 'A compact sequence with an energetic, measured beat.' },
  { name: 'Orbit', family: 'Rotational', title: 'Orbiting loader', style: 'loaderOrbit', description: 'A small satellite follows its own circular path.' },
  { name: 'Pulse', family: 'Pulse', title: 'Pulse scale loader', style: 'loaderPulse', description: 'A quiet pulse for a softer loading state.' },
  { name: 'Dual Ring', family: 'Rotational', title: 'Dual ring spinner', style: 'loaderDualRing', description: 'Two contrasting arcs move together in one loop.' },
  { name: 'Wave', family: 'Linear', title: 'Vertical wave bars', style: 'loaderWave', children: 5, description: 'A flowing sequence inspired by sound and movement.' },
  { name: 'Flip', family: 'Transform', title: '3D flip loader', style: 'loaderFlip', description: 'A simple shape turns over to reveal another side.' },
  { name: 'Spiral', family: 'Rotational', title: 'Spiral spinner', style: 'loaderSpiral', description: 'A minimal sweep of color in constant rotation.' },
  { name: 'Sweep', family: 'Linear', title: 'Horizontal sweep bar', style: 'loaderSweep', description: 'A line of movement travels from one side to the other.' },
  { name: 'Ripple', family: 'Pulse', title: 'Ripple pulse loader', style: 'loaderRipple', description: 'Concentric circles expand like ripples on water.' },
  { name: 'Tiles', family: 'Transform', title: 'Pulsing tile loader', style: 'loaderTiles', children: 4, description: 'Four soft tiles light up in a gentle, circular rhythm.' },
] as const;

type Motion = typeof motions[number];

function MotionVisual({ motion }: { motion: Motion }) {
  const children = 'children' in motion ? motion.children : 0;
  return (
    <div className={styles[motion.style]} aria-hidden="true">
      {Array.from({ length: children }, (_, index) => <span key={index} />)}
    </div>
  );
}

const MotionLabSection: React.FC<MotionLabSectionProps> = ({
  warmPalette,
  spinnerSpeed,
  onSpinnerSpeedChange,
}) => {
  const [selectedName, setSelectedName] = useState<Motion['name']>('Ring');
  const [paused, setPaused] = useState(false);
  const selected = motions.find(motion => motion.name === selectedName) ?? motions[0];
  const speedProgress = ((spinnerSpeed - 0.6) / 1.2) * 100;

  return (
    <section
      className={`${styles.loaderPanel} ${warmPalette ? styles.loaderPanelWarm : ''} ${paused ? styles.motionPaused : ''}`}
      aria-labelledby="motion-lab-title"
    >
      <div className={styles.motionHeader}>
        <div>
          <p className={styles.panelEyebrow}>04 / IN MOTION</p>
          <h3 id="motion-lab-title">Motion Lab</h3>
          <p className={styles.panelDescription}>Explore the little movements that make waiting feel less like waiting.</p>
        </div>
        <span className={styles.motionCount}>12 STUDIES <span aria-hidden="true">✳</span></span>
      </div>

      <div className={styles.motionWorkspace}>
        <div className={styles.motionFeature}>
          <div className={styles.motionFeatureTop}>
            <span>NOW EXPLORING</span>
            <span>{warmPalette ? 'WARM' : 'COOL'} / {paused ? 'PAUSED' : 'LIVE'}</span>
          </div>
          <div className={styles.motionStage} aria-hidden="true">
            <div className={styles.motionStageOrbit} />
            <div className={styles.motionStageVisual}><MotionVisual motion={selected} /></div>
          </div>
          <div className={styles.motionFeatureInfo} aria-live="polite">
            <div>
              <span className={styles.motionFamily}>{selected.family} / STUDY {String(motions.indexOf(selected) + 1).padStart(2, '0')}</span>
              <h4>{selected.name}</h4>
              <p>{selected.description}</p>
            </div>
            <span className={styles.motionFeatureMark} aria-hidden="true">↗</span>
          </div>
        </div>

        <div className={styles.motionCollection}>
          <div className={styles.motionCollectionHeading}>
            <div>
              <span className={styles.motionCollectionLabel}>THE COLLECTION</span>
              <h4>Pick a movement</h4>
            </div>
            <span className={styles.motionCollectionHint}>Select to preview</span>
          </div>
          <div className={styles.loaderGrid} role="group" aria-label="Motion studies">
            {motions.map((motion, index) => (
              <button
                key={motion.name}
                type="button"
                title={motion.title}
                className={`${styles.loaderTile} ${motion.name === selectedName ? styles.loaderTileSelected : ''}`}
                aria-pressed={motion.name === selectedName}
                onClick={() => setSelectedName(motion.name)}
              >
                <span className={styles.motionIndex} aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                <MotionVisual motion={motion} />
                <span>{motion.name}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className={styles.motionToolbar}>
        <div className={styles.motionToolbarIntro}>
          <span className={styles.motionToolbarIcon} aria-hidden="true">◌</span>
          <div><strong>Make it your own</strong><p>Adjust the pace or take a pause.</p></div>
        </div>
        <div className={styles.motionToolbarControls}>
          <div className={styles.speedControl}>
            <div className={styles.speedHeading}>
              <label htmlFor="motion-speed">Animation speed</label>
              <output htmlFor="motion-speed">{spinnerSpeed.toFixed(1)}x</output>
            </div>
            <input
              id="motion-speed"
              type="range"
              min={0.6}
              max={1.8}
              step={0.1}
              value={spinnerSpeed}
              aria-valuetext={`${spinnerSpeed.toFixed(1)} times speed`}
              style={{ '--speed-progress': `${speedProgress}%` } as React.CSSProperties}
              onChange={event => onSpinnerSpeedChange(Number(event.target.value))}
            />
            <div className={styles.speedScale} aria-hidden="true"><span>0.6x</span><span>1.8x</span></div>
          </div>
          <div className={styles.motionActions}>
            <button type="button" className={styles.motionPauseButton} onClick={() => setPaused(current => !current)}>
              <span aria-hidden="true">{paused ? '▶' : 'Ⅱ'}</span> {paused ? 'Resume animations' : 'Pause animations'}
            </button>
            <button type="button" className={styles.motionResetButton} onClick={() => onSpinnerSpeedChange(1)} disabled={spinnerSpeed === 1}>
              Reset speed
            </button>
          </div>
        </div>
      </div>
      <p className={styles.reducedMotionNote}>Animations are turned off to respect your reduced-motion preference.</p>
    </section>
  );
};

export default MotionLabSection;
