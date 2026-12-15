import { EditModeProvider } from "../edit-mode";
import { Gallery } from "../gallery";
import { MoonScene } from "../moon";
import { PricingSection } from "../pricing-section";
import { PricingButton } from "../pricing-button";
import styles from "../pricing.module.css";
import { TypingCommands } from "../typing-commands";

export default function Home() {
  return (
    <main className={styles.page}>
      <EditModeProvider>
        <MoonScene>
          <div className={styles.galleryFrame}>
            <Gallery />
            <PricingButton />
          </div>
        </MoonScene>
        <PricingSection />
        <TypingCommands />
      </EditModeProvider>
    </main>
  );
}
