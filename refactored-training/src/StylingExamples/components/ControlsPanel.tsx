import React, { useState } from 'react';
import styles from '../StylingExamples.module.css';
import DemoButton from './DemoButton';

type ControlsPanelProps = {
  compactMode: boolean;
  warmPalette: boolean;
  onCompactModeChange: (nextValue: boolean) => void;
  onWarmPaletteChange: (nextValue: boolean) => void;
};

const ControlsPanel: React.FC<ControlsPanelProps> = ({
  compactMode,
  warmPalette,
  onCompactModeChange,
  onWarmPaletteChange,
}) => {
  const [viewMode, setViewMode] = useState('Grid');

  return (
    <article className={`${styles.panel} ${styles.controlsPanel}`}>
      <div className={styles.panelHeading}>
        <div><p className={styles.panelEyebrow}>01 / INTERACTIONS</p><h3>Controls</h3></div>
        <span className={styles.panelIcon} aria-hidden="true">↗</span>
      </div>
      <p className={styles.panelDescription}>The little things you click, select, and switch.</p>

      <div className={styles.controlsSection}>
        <p className={styles.controlsLabel}>Buttons</p>
        <div className={styles.buttonRow}>
          <DemoButton variant="primary">Primary Action</DemoButton>
          <DemoButton variant="ghost">Ghost Action</DemoButton>
          <DemoButton variant="warning">Destructive</DemoButton>
        </div>
      </div>

      <div className={styles.controlsSection}>
        <p className={styles.controlsLabel}>Input examples</p>
        <div className={styles.controlsFieldGrid}>
          <label className={styles.controlsField}>
            Search
            <input className={styles.controlsInput} type="text" placeholder="Find component..." />
          </label>
          <label className={styles.controlsField}>
            Priority
            <select className={styles.controlsSelect} defaultValue="normal">
              <option value="low">Low</option>
              <option value="normal">Normal</option>
              <option value="high">High</option>
            </select>
          </label>
        </div>
      </div>

      <div className={styles.controlsSection}>
        <p className={styles.controlsLabel}>View mode</p>
        <div className={styles.segmentGroup} role="group" aria-label="View mode examples">
          {['Grid', 'List', 'Split'].map(mode => (
            <button
              key={mode}
              type="button"
              className={`${styles.segmentButton} ${viewMode === mode ? styles.segmentButtonActive : ''}`}
              aria-pressed={viewMode === mode}
              onClick={() => setViewMode(mode)}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.toggleGroup}>
        <label className={styles.toggle}>
          <span>Compact mode</span>
          <input type="checkbox" checked={compactMode} onChange={event => onCompactModeChange(event.target.checked)} />
        </label>
        <label className={styles.toggle}>
          <span>Warm palette loaders</span>
          <input type="checkbox" checked={warmPalette} onChange={event => onWarmPaletteChange(event.target.checked)} />
        </label>
      </div>
    </article>
  );
};

export default ControlsPanel;
