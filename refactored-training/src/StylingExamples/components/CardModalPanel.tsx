import React from 'react';
import styles from '../StylingExamples.module.css';

const CardModalPanel: React.FC = () => {
  return (
    <article className={`${styles.panel} ${styles.cardPanel}`}>
      <div className={styles.panelHeading}>
        <div><p className={styles.panelEyebrow}>02 / COMPOSITION</p><h3>Card + Modal Preview</h3></div>
        <span className={styles.panelIcon} aria-hidden="true">✦</span>
      </div>
      <p className={styles.panelDescription}>A study in hierarchy, surfaces, and emphasis.</p>
      <div className={styles.cardPreview}>
        <span className={styles.challengeTag}>THE DAILY EDIT <span>✳</span></span>
        <div>
          <strong>Daily Challenge</strong>
          <p>Clear a 16x16 board with fewer than 60 moves.</p>
        </div>
        <button type="button" className={styles.primaryButton}>Join Challenge <span aria-hidden="true">↗</span></button>
      </div>

      <div className={styles.modalMock}>
        <span className={styles.mockLabel}>DIALOG PREVIEW</span>
        <div className={styles.modalTitle}>Confirm action</div>
        <p>This area mirrors the modal hierarchy and button emphasis.</p>
        <div className={styles.modalActions}>
          <button type="button" className={styles.primaryButton}>Confirm</button>
          <button type="button" className={styles.ghostButton}>Cancel</button>
        </div>
      </div>
    </article>
  );
};

export default CardModalPanel;
