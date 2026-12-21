import { useEffect, useState } from "react";
import { BackLink } from "../../components/BackLink/BackLink";
import { SlideToCall } from "../../components/SlideToCall/SlideToCall";
import {
  EMERGENCY_MESSAGES,
  addressLines,
  directionsLinks,
  formatAgeLines,
  formatAllergies,
  formatIdentity,
  formatLongDate,
  formatWeight,
  loadEmergencyInfo,
  readCachedEmergencyInfo,
  telHref,
  type EmergencyInfo,
} from "../../lib/emergency";
import { useNow } from "../../lib/useNow";
import styles from "./Emergency.module.css";
import { ownerName, t } from "../../lib/i18n";

type State =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; info: EmergencyInfo | null };

/** Urgence: call the vet, get directions, and Maya's key facts to give over the phone. */
export function Emergency() {
  const now = useNow();
  // Usually already loaded by Accueil (prefetch): shown at once, then refreshed.
  const [state, setState] = useState<State>(() => {
    const cached = readCachedEmergencyInfo();
    return cached === undefined ? { status: "loading" } : { status: "ready", info: cached };
  });

  useEffect(() => {
    let cancelled = false;
    loadEmergencyInfo()
      .then((info) => {
        if (!cancelled) setState({ status: "ready", info });
      })
      .catch(() => {
        // Keep showing the last loaded page if the refresh fails (e.g. weak signal at the vet).
        if (!cancelled) setState((previous) => (previous.status === "ready" ? previous : { status: "error" }));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className={styles.page}>
      <BackLink to="/" />
      <h1 className={styles.title}>{t("Urgence")}</h1>

      {state.status === "loading" && <p className={styles.muted}>{t("Chargement…")}</p>}
      {state.status === "error" && (
        <p className={styles.error} role="alert">
          {EMERGENCY_MESSAGES.loadFailed}
        </p>
      )}
      {state.status === "ready" && !state.info && <p className={styles.muted}>{EMERGENCY_MESSAGES.noAccess}</p>}
      {state.status === "ready" && state.info && <EmergencyContent info={state.info} now={now} />}
    </main>
  );
}

function EmergencyContent({ info, now }: { info: EmergencyInfo; now: Date }) {
  const callHref = telHref(info.vetPhone);
  const directions = info.vetAddress ? directionsLinks(info.vetAddress) : null;
  const ageLines = formatAgeLines(info.birthDate, now);
  const identity = formatIdentity(info.neutered, info.microchipped);

  return (
    <>
      <section className={styles.card} aria-labelledby="vet-title">
        <p className={styles.kicker}>{t("Vétérinaire")}</p>
        {info.vetName ? (
          <h2 id="vet-title" className={styles.name}>
            {info.vetName}
          </h2>
        ) : (
          <h2 id="vet-title" className={styles.muted}>
            {EMERGENCY_MESSAGES.noVet}
          </h2>
        )}
        {info.vetAddress && (
          <address className={styles.address}>
            {addressLines(info.vetAddress).map((line) => (
              <span key={line}>{line}</span>
            ))}
          </address>
        )}
        {info.vetPhone && <p className={styles.phone}>{info.vetPhone}</p>}
        {callHref && (
          <SlideToCall
            href={callHref}
            label={t("Glisser pour appeler")}
            accessibleLabel={info.vetName ? t("Appeler {name}", { name: info.vetName }) : t("Appeler la vétérinaire")}
          />
        )}
      </section>

      {directions && (
        <section className={styles.card} aria-labelledby="directions-title">
          <h2 id="directions-title" className={styles.cardTitle}>
            {t("Itinéraire")}
          </h2>
          <div className={styles.directions}>
            <a className={styles.mapLink} href={directions.google} target="_blank" rel="noopener noreferrer">
              Google Maps
            </a>
            <a className={styles.mapLink} href={directions.waze} target="_blank" rel="noopener noreferrer">
              Waze
            </a>
            <a className={styles.mapLink} href={directions.apple} target="_blank" rel="noopener noreferrer">
              {t("Plans")}
            </a>
          </div>
        </section>
      )}

      <section className={styles.card} aria-labelledby="cat-title">
        <h2 id="cat-title" className={styles.cardTitle}>
          {t("Fiche de {name}", { name: ownerName(info.catName) })}
        </h2>
        <dl className={styles.facts}>
          {info.breed && (
            <div className={styles.fact}>
              <dt>{t("Race")}</dt>
              <dd>{info.breed}</dd>
            </div>
          )}
          {ageLines && (
            <div className={styles.fact}>
              <dt>{t("Âge")}</dt>
              <dd>
                {ageLines.age && <span className={styles.value}>{ageLines.age}</span>}
                <span className={styles.detail}>{ageLines.born}</span>
              </dd>
            </div>
          )}
          <div className={styles.fact}>
            <dt>{t("Poids")}</dt>
            <dd>
              {info.lastWeight ? (
                <>
                  <span className={styles.value}>{formatWeight(info.lastWeight.kg)}</span>
                  <span className={styles.detail}>{t("pesée le {date}", { date: formatLongDate(info.lastWeight.on) })}</span>
                </>
              ) : (
                t("Pas encore de pesée")
              )}
            </dd>
          </div>
          {identity && (
            <div className={styles.fact}>
              <dt>{t("Identité")}</dt>
              <dd>{identity}</dd>
            </div>
          )}
          <div className={styles.fact}>
            <dt>{t("Vaccins")}</dt>
            <dd>
              {info.lastVaccine ? (
                <>
                  <span className={styles.value}>{t("Dernier le {date}", { date: formatLongDate(info.lastVaccine.on) })}</span>
                  {info.lastVaccine.nextDate && (
                    <span className={styles.detail}>
                      {t("Prochain rappel le {date}", { date: formatLongDate(info.lastVaccine.nextDate) })}
                    </span>
                  )}
                </>
              ) : (
                t("Aucun vaccin enregistré")
              )}
            </dd>
          </div>
          <div className={styles.fact}>
            <dt>{t("Allergies")}</dt>
            <dd>{formatAllergies(info.allergies)}</dd>
          </div>
          <div className={styles.fact}>
            <dt>{t("Traitement")}</dt>
            <dd>
              {info.treatments.length === 0 ? (
                t("Aucun traitement en cours")
              ) : (
                <ul className={styles.treatments}>
                  {info.treatments.map((treatment) => (
                    <li key={`${treatment.medication}-${treatment.endDate}`}>
                      {treatment.medication}, {treatment.dose}, {treatment.schedule} (
                      {t("jusqu'au {date}", { date: formatLongDate(treatment.endDate) })})
                    </li>
                  ))}
                </ul>
              )}
            </dd>
          </div>
        </dl>
      </section>
    </>
  );
}
