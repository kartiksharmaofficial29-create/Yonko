import { LoginPage } from '@/pages/auth/LoginPage';

export type WapolModalType = 'architecture' | 'audit';

export function HeroSection({
  loginOpen = false,
  onOpenModal,
}: {
  loginOpen?: boolean;
  onOpenModal?: (type: WapolModalType) => void;
}) {
  return (
    <section
      id="product"
      className="wapol-hero"
      aria-label="WAPOL industrial maintenance intelligence"
    >
      <div className="wapol-stage">
        <p className="wapol-kicker">
          MECHANICAL RELIABILITY
          <br />
          STARTS HERE
        </p>

        <div className="wapol-giant" aria-hidden="true">
          WAPOL
        </div>
        <div className="wapol-orbit" aria-hidden="true" />

        <div className="wapol-robot-wrap">
          <img
            className="wapol-robot"
            src="/wapol-robot.webp"
            alt="Black WAPOL industrial robotic arm on a concrete pedestal"
            width={423}
            height={564}
            fetchPriority="high"
          />
        </div>

        <div
          className="wapol-copy"
          inert={loginOpen || undefined}
          aria-hidden={loginOpen}
        >
          <h1>
            UPTIME
            <br />
            SYSTEMS
          </h1>
          <p>
            Give supervisors and technicians one clear process for reporting equipment issues,
            reviewing triage details, assigning repairs, and recording the outcome.
          </p>
          <div className="wapol-ctas">
            <a className="btn-sharp" href="#showcase-section">
              EXPLORE WORKFLOWS ↗
            </a>
            <button type="button" onClick={() => onOpenModal?.('architecture')}>
              INSPECT ARCHITECTURE
            </button>
          </div>
        </div>

        <div
          className="wapol-aside"
          inert={loginOpen || undefined}
          aria-hidden={loginOpen}
        >
          <div className="wapol-telemetry font-mono-tech">
            <small>WORK ORDER // SAMPLE</small>
            <strong>CNC-02 // SPINDLE REVIEW</strong>
          </div>
          <p>
            REPAIR WORKFLOW
            <br />
            FOR YOUR
            <br />
            SHOP FLOOR
          </p>
        </div>

        <div
          className="wapol-login-panel"
          inert={!loginOpen || undefined}
          aria-hidden={!loginOpen}
        >
          <LoginPage active={loginOpen} />
        </div>
      </div>
    </section>
  );
}
