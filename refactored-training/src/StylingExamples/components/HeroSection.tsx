import React from 'react';
import styles from '../StylingExamples.module.css';

const HeroSection: React.FC = () => {
  return (
    <header className={styles.hero}>
      <div className={styles.heroCopy}>
        <p className={styles.eyebrow}>The creative toolkit <span> /  01</span></p>
        <h2>Styling Examples</h2>
        <p className={styles.heroText}>
          A little space to explore the details that make an interface feel right.
          Play with components, color, and motion.
        </p>
        <div className={styles.heroChips}>
          <span className={styles.chip}>Components</span>
          <span className={styles.chip}>Interactions</span>
          <span className={styles.chip}>Motion</span>
        </div>
      </div>
      <div className={styles.heroArt} aria-hidden="true">
        <div className={styles.heroOrbit}>
          <span className={styles.heroOrb} />
          <span className={styles.heroStar}>✳</span>
        </div>
        <span className={styles.heroArtLabel}>A STUDY IN<br />THE DETAILS</span>
      </div>
    </header>
  );
};

export default HeroSection;
