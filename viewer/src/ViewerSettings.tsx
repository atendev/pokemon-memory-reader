import { useShowEggSpecies } from "./eggs";
import { CARD, FOCUS_RING, HEADLINE, SETTING_NOTE, TOGGLE } from "./ui";

/** The settings this browser keeps itself. They apply at once, so they sit outside the program's form. */
export function ViewerSettings() {
  const [showEggSpecies, setShowEggSpecies] = useShowEggSpecies();
  return (
    <section className={CARD} aria-labelledby="set-viewer">
      <h3 className={HEADLINE} id="set-viewer">
        Display
      </h3>
      <label className={TOGGLE} htmlFor="set-egg-species">
        <input
          id="set-egg-species"
          type="checkbox"
          className={FOCUS_RING}
          checked={showEggSpecies}
          aria-describedby="set-egg-species-note"
          onChange={(event) => setShowEggSpecies(event.target.checked)}
        />
        Show the species inside an egg
      </label>
      <p className={SETTING_NOTE} id="set-egg-species-note">
        Saved in this browser and applied right away.
      </p>
    </section>
  );
}
