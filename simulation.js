
/**
 * RAKSHAK Lite — Simulation Module
 *
 * Drives the automatic demo sequence for hackathon presentation.
 * Generates realistic sequences of emergencies with timing
 * to showcase all system features in ~3 minutes.
 *
 * DEMO SEQUENCE:
 *   Phase 1 (0-30s): Normal operation — show AI assignments
 *   Phase 2 (30-60s): Go offline — queue emergencies
 *   Phase 3 (60-90s): Come back online — watch sync unfold
 *   Phase 4 (90s+): Continuous stream for sustained demo
 */

const RakshakSimulation = (() => {

  let isRunning    = false;
  let timers       = [];
  let autoInterval = null;

  // Scripted scenario for the demo presentation
  const DEMO_SCRIPT = [
    { delay: 2000,  type: 'road_accident',  x: 3, y: 4, severity: 4, note: 'Demo start: high-severity accident' },
    { delay: 5000,  type: 'cardiac_arrest', x: 7, y: 2, severity: 5, note: 'Cardiac arrest — watch speciality matching' },
    { delay: 10000, type: 'snake_bite',     x: 1, y: 8, severity: 3, note: 'Rural snake bite — distance scoring' },
    { delay: 16000, type: 'childbirth',     x: 6, y: 6, severity: 3, note: 'Emergency childbirth' },
    // Offline phase starts at ~20s in demo mode (triggered manually or auto)
    { delay: 22000, type: 'fire_casualty',  x: 4, y: 3, severity: 4, note: 'OFFLINE QUEUED: Fire casualty' },
    { delay: 28000, type: 'poisoning',      x: 8, y: 7, severity: 4, note: 'OFFLINE QUEUED: Poisoning' },
    { delay: 34000, type: 'assault',        x: 2, y: 5, severity: 3, note: 'OFFLINE QUEUED: Assault' },
    // Network restored at ~40s — sync happens automatically
    { delay: 50000, type: 'drowning',       x: 5, y: 9, severity: 4, note: 'Post-sync: drowning' },
    { delay: 58000, type: 'fever_critical', x: 0, y: 3, severity: 3, note: 'Continuous: fever/seizure' },
    { delay: 65000, type: 'fall_injury',    x: 9, y: 1, severity: 2, note: 'Minor: fall' },
  ];

  // ── Run full scripted demo ────────────────────────────────────────────────────
  function runDemoScript() {
    if (isRunning) return;
    isRunning = true;

    DEMO_SCRIPT.forEach(script => {
      const timer = setTimeout(() => {
        // Special handling for offline phase
        if (script.delay === 22000) {
          // Auto go-offline for the demo
          if (RakshakEngine.getSnapshot().isOnline) {
            RakshakEngine.toggleNetwork();
          }
        }
        if (script.delay === 40000) {
          // Auto restore network
          if (!RakshakEngine.getSnapshot().isOnline) {
            RakshakEngine.toggleNetwork();
          }
        }

        const typeDef = RakshakData.EMERGENCY_TYPES.find(t => t.type === script.type);
        RakshakEngine.triggerEmergency({
          typeDef,
          x: script.x,
          y: script.y,
          severity: script.severity,
        });
      }, script.delay);

      timers.push(timer);
    });
  }

  // ── Single random emergency trigger ──────────────────────────────────────────
  function triggerRandom() {
    RakshakEngine.triggerEmergency();
  }

  // ── Start continuous auto-simulation ─────────────────────────────────────────
  function startAuto(intervalMs = 8000) {
    if (autoInterval) return;
    autoInterval = setInterval(triggerRandom, intervalMs);
  }

  // ── Stop all simulation ───────────────────────────────────────────────────────
  function stop() {
    isRunning = false;
    timers.forEach(t => clearTimeout(t));
    timers = [];
    if (autoInterval) {
      clearInterval(autoInterval);
      autoInterval = null;
    }
  }

  // ── Stress test: rapid fire emergencies ──────────────────────────────────────
  function stressTest(count = 5) {
    for (let i = 0; i < count; i++) {
      setTimeout(() => triggerRandom(), i * 400);
    }
  }

  return { runDemoScript, triggerRandom, startAuto, stop, stressTest };

})();

