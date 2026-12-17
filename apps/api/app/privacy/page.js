export const metadata = {
  title: "Privacy Policy — Fluency Activator",
  description: "Privacy, voice processing, and account deletion policy for Fluency Activator.",
};

export default function PrivacyPolicyPage() {
  return (
    <main
      style={{
        maxWidth: 760,
        margin: "40px auto",
        padding: "0 20px 60px",
        lineHeight: 1.7,
      }}
    >
      <h1 style={{ fontSize: 30, marginBottom: 6 }}>Fluency Activator — Privacy Policy</h1>
      <p style={{ color: "var(--text-muted)", marginTop: 0 }}>
        Effective Date: December 17, 2026
      </p>

      <section className="card" style={{ marginBottom: 16 }}>
        <h2 style={{ marginTop: 0, fontSize: 18 }}>1. Information We Collect</h2>
        <p>
          When you register for Fluency Activator, we store your name, email address, authentication
          credentials (hashed password or OAuth identifier), enrollment status, learning preferences,
          evaluated text transcripts, and level mastery progress.
        </p>
      </section>

      <section className="card" style={{ marginBottom: 16 }}>
        <h2 style={{ marginTop: 0, fontSize: 18 }}>2. Student Voice & Speech Recognition Privacy</h2>
        <p>
          Fluency Activator <strong>does not retain raw student voice recordings by default</strong>.
          When you tap the microphone in the Android app, audio is processed through your device&apos;s
          native Android speech recognition service, and only the resulting text transcript is sent to
          our server for deterministic educational evaluation and revision recommendations.
        </p>
        <p style={{ marginBottom: 0 }}>
          Student practice and formal assessments never invoke mandatory paid AI models.
        </p>
      </section>

      <section className="card" style={{ marginBottom: 16 }}>
        <h2 style={{ marginTop: 0, fontSize: 18 }}>3. Data Security & Storage</h2>
        <p style={{ marginBottom: 0 }}>
          Mobile authentication sessions are stored inside Android&apos;s hardware-backed encrypted
          storage (<code>expo-secure-store</code>). All production traffic uses HTTPS/TLS, and
          database records are isolated on a private network with encrypted off-site backups.
        </p>
      </section>

      <section className="card" style={{ marginBottom: 16 }}>
        <h2 style={{ marginTop: 0, fontSize: 18 }}>4. Data Retention & Account Deletion</h2>
        <p style={{ marginBottom: 0 }}>
          Registered students can permanently delete their account and associated learning history,
          sessions, attempts, and progress records at any time via the authenticated{" "}
          <code>DELETE /api/v1/profile</code> endpoint or by contacting the administrator.
        </p>
      </section>

      <section className="card">
        <h2 style={{ marginTop: 0, fontSize: 18 }}>5. Minors Privacy</h2>
        <p style={{ marginBottom: 0 }}>
          Accounts for learners under applicable age thresholds require parent, guardian, or
          institution authorization before course enrollment is granted.
        </p>
      </section>
    </main>
  );
}
