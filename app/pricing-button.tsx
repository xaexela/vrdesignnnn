"use client";

import styles from "./pricing.module.css";

const pricingLabel = "Услуги и цены";

export function scrollToPricing() {
  const section = document.getElementById("services");
  if (!section) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  section.focus({ preventScroll: true });
  section.scrollIntoView({ behavior: reduceMotion ? "instant" : "smooth" });
}

export function PricingButton() {
  return (
    <button className={styles.pricingButton} type="button" onClick={scrollToPricing}>
      <span className={styles.buttonContent}>
        {pricingLabel}
        <span className={styles.arrow} aria-hidden="true" />
      </span>
      <span className={styles.buttonFill} aria-hidden="true">
        <span className={styles.buttonContent}>
          {pricingLabel}
          <span className={styles.arrow} />
        </span>
      </span>
    </button>
  );
}
