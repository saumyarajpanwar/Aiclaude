/**
 * RAKSHAK Lite — Core Engine
 *
 * Manages application state, offline queue, sync logic,
 * and orchestrates AI decisions with resource mutation.
 *
 * OFFLINE-FIRST DESIGN:
 *   1. All events are added to pendingQueue regardless of connectivity.
 *   2. When ONLINE: events are immediately processed by AI + dispatched.
 *   3. When OFFLINE: events queue up, resources are tentatively reserved,
 *      and full AI optimization runs when network is restored.
 *   4. On sync: all queued events reprocessed with latest resource state.
 */

const RakshakEngine = (() => {

  // ── Application State ────────────────────────────────────────────────────────
  let state = {
    ambulances:    [],
    hospitals:     [],
    police:        [],
    emergencies:   [],       // all logged emergencies
    assignments:   [],       // completed assignments
    pendingQueue:  [],       // offline queue
    isOnline:      true,
    totalTimeSaved:     0,
    totalAIDecisions:   0,
    naiveResponseTotal: 0,
    aiResponseTotal:    0,
  };

  // ── Listeners (for UI reactivity) ────────────────────────────────────────────
  const listeners = [];
  function subscribe(fn) { listeners.push(fn); }
  function emit(event, payload) { listeners.forEach(fn => fn(event, payload)); }

  // ── Initialize engine with fresh data clones ──────────────────────────────────
  function init() {
    // Deep clone to avoid mutating original data constants
    state.ambulances = JSON.parse(JSON.stringify(RakshakData.AMBULANCES));
    state.hospitals  = JSON.parse(JSON.stringify(RakshakData.HOSPITALS));
    state.police     = JSON.parse(JSON.stringify(RakshakData.POLICE_UNITS));
    state.emergencies  = [];
    state.assignments  = [];
    state.pendingQueue = [];
    state.isOnline     = true;
    state.totalTimeSaved     = 0;
    state.totalAIDecisions   = 0;
    state.naiveResponseTotal = 0;
    state.aiResponseTotal    = 0;

    emit('init', getSnapshot());
  }

  // ── Create Emergency Event ────────────────────────────────────────────────────
  function createEmergency(overrides = {}) {
    const types = RakshakData.EMERGENCY_TYPES;
    const typeDef = overrides.typeDef || types[Math.floor(Math.random() * types.length)];
    const villages = RakshakData.VILLAGES;

    const emergency = {
      id:        'EMG-' + String(state.emergencies.length + 1).padStart(3, '0'),
      type:      typeDef.type,
      typeLabel: typeDef.label,
      icon:      typeDef.icon,
      severity:  overrides.severity || typeDef.severity,
      x:         overrides.x !== undefined ? overrides.x : Math.floor(Math.random() * 10),
      y:         overrides.y !== undefined ? overrides.y : Math.floor(Math.random() * 10),
      village:   villages[Math.floor(Math.random() * villages.length)],
      timestamp: Date.now(),
      status:    'pending',  // pending → assigned → resolved
      queuedOffline: !state.isOnline,
    };

    return emergency;
  }

  // ── Trigger an Emergency ──────────────────────────────────────────────────────
  function triggerEmergency(overrides = {}) {
    const emergency = createEmergency(overrides);
    state.emergencies.push(emergency);
    emit('emergency_created', emergency);

    if (state.isOnline) {
      // Process immediately
      processEmergency(emergency);
    } else {
      // Queue for later — tentatively reserve nearest ambulance
      state.pendingQueue.push(emergency);
      emit('queued_offline', { emergency, queueLength: state.pendingQueue.length });
      // Optimistic UI: mark emergency as queued
      emergency.status = 'queued';
    }

    return emergency;
  }

  // ── Process a Single Emergency ────────────────────────────────────────────────
  function processEmergency(emergency) {
    // Simulate slight async delay for realism (AI thinking)
    setTimeout(() => {
      const decision = RakshakAI.decide(
        emergency,
        state.ambulances,
        state.hospitals,
        state.police
      );

      // Apply resource mutations based on decision
      applyDecision(emergency, decision);

      emit('emergency_assigned', { emergency, decision });
    }, 300 + Math.random() * 500); // 300–800ms "AI processing time"
  }

  // ── Apply AI Decision to State ────────────────────────────────────────────────
  function applyDecision(emergency, decision) {
    emergency.status = 'assigned';

    // Mutate ambulance
    if (decision.ambulance) {
      const amb = state.ambulances.find(a => a.id === decision.ambulance.id);
      if (amb) {
        amb.status = 'dispatched';
        amb.assignedTo = emergency.id;
        // Simulate fuel consumption based on distance
        const dist = Math.sqrt(
          Math.pow(emergency.x - amb.x, 2) + Math.pow(emergency.y - amb.y, 2)
        );
        amb.fuel = Math.max(0, amb.fuel - Math.round(dist * 3));
        // Simulate return after 30-90s (for demo pacing)
        scheduleReturn(amb, emergency, dist);
      }
    }

    // Mutate hospital
    if (decision.hospital) {
      const hosp = state.hospitals.find(h => h.id === decision.hospital.id);
      if (hosp) {
        hosp.occupancy = Math.min(hosp.capacity, hosp.occupancy + 1);
        RakshakAI.updateHospitalForecast(hosp);
      }
    }

    // Mutate police
    if (decision.police) {
      const pol = state.police.find(p => p.id === decision.police.id);
      if (pol) {
        pol.status = 'responding';
        pol.assignedTo = emergency.id;
        setTimeout(() => {
          pol.status = 'available';
          pol.assignedTo = null;
          emit('resource_updated', { type: 'police', resource: pol });
        }, 20000 + Math.random() * 20000);
      }
    }

    // Log assignment
    const assignment = {
      id:              'ASG-' + String(state.assignments.length + 1).padStart(3, '0'),
      emergencyId:     emergency.id,
      emergencyLabel:  emergency.typeLabel,
      emergencyIcon:   emergency.icon,
      hospital:        decision.hospital,
      ambulance:       decision.ambulance,
      police:          decision.police,
      aiResponseTime:  decision.aiResponseTime,
      naiveResponseTime: decision.naiveResponseTime,
      timeSaved:       decision.timeSaved,
      efficiencyScore: decision.efficiencyScore,
      decisionLog:     decision.decisionLog,
      hospitalScore:   decision.hospitalScore,
      ambulanceScore:  decision.ambulanceScore,
      timestamp:       Date.now(),
      syncedFromOffline: emergency.queuedOffline || false,
    };

    state.assignments.push(assignment);

    // Update aggregate metrics
    state.totalTimeSaved     += decision.timeSaved;
    state.totalAIDecisions   += 1;
    state.aiResponseTotal    += decision.aiResponseTime;
    state.naiveResponseTotal += decision.naiveResponseTime;

    emit('assignment_logged', assignment);
    emit('state_updated', getSnapshot());
  }

  // ── Schedule Ambulance Return ─────────────────────────────────────────────────
  function scheduleReturn(ambulance, emergency, distance) {
    // Dispatch to scene + patient transport + return = 3x travel time
    const returnDelay = Math.round(distance * 4 * 3) * 1000; // convert min to ms (sped up for demo)
    const demoDelay = Math.min(returnDelay, 15000) + 5000; // cap at 20s for demo

    setTimeout(() => {
      ambulance.status = 'available';
      ambulance.assignedTo = null;
      // Move ambulance to hospital location (returned from drop-off)
      const hosp = state.hospitals.find(h => h.id === emergency.assignedHospitalId);
      if (hosp) {
        ambulance.x = hosp.x;
        ambulance.y = hosp.y;
      }
      emit('resource_updated', { type: 'ambulance', resource: ambulance });
      emit('state_updated', getSnapshot());
    }, demoDelay);
  }

  // ── Toggle Network Status ─────────────────────────────────────────────────────
  function toggleNetwork() {
    state.isOnline = !state.isOnline;
    emit('network_changed', state.isOnline);

    if (state.isOnline && state.pendingQueue.length > 0) {
      // SYNC: reprocess all queued emergencies with latest resource state
      syncOfflineQueue();
    }

    return state.isOnline;
  }

  // ── Offline Sync ──────────────────────────────────────────────────────────────
  function syncOfflineQueue() {
    const queued = [...state.pendingQueue];
    state.pendingQueue = [];

    emit('sync_started', { count: queued.length });

    // Process sequentially with staggered delays to show sync animation
    queued.forEach((emergency, index) => {
      setTimeout(() => {
        emergency.queuedOffline = true;
        emergency.status = 'pending';
        processEmergency(emergency);

        if (index === queued.length - 1) {
          emit('sync_complete', { count: queued.length });
        }
      }, index * 800); // stagger 800ms apart
    });
  }

  // ── Resolve/Close Emergency ───────────────────────────────────────────────────
  function resolveEmergency(emergencyId) {
    const emergency = state.emergencies.find(e => e.id === emergencyId);
    if (emergency) {
      emergency.status = 'resolved';
      // Free up hospital bed
      const assignment = state.assignments.find(a => a.emergencyId === emergencyId);
      if (assignment && assignment.hospital) {
        const hosp = state.hospitals.find(h => h.id === assignment.hospital.id);
        if (hosp) hosp.occupancy = Math.max(0, hosp.occupancy - 1);
      }
      emit('emergency_resolved', emergency);
      emit('state_updated', getSnapshot());
    }
  }

  // ── Read-only State Snapshot ──────────────────────────────────────────────────
  function getSnapshot() {
    return {
      ambulances:    state.ambulances,
      hospitals:     state.hospitals,
      police:        state.police,
      emergencies:   state.emergencies,
      assignments:   state.assignments,
      pendingQueue:  state.pendingQueue,
      isOnline:      state.isOnline,
      metrics: {
        totalTimeSaved:     state.totalTimeSaved.toFixed(0),
        totalAIDecisions:   state.totalAIDecisions,
        avgAIResponse:      state.totalAIDecisions > 0
          ? (state.aiResponseTotal    / state.totalAIDecisions).toFixed(1)
          : 0,
        avgNaiveResponse:   state.totalAIDecisions > 0
          ? (state.naiveResponseTotal / state.totalAIDecisions).toFixed(1)
          : 0,
        avgEfficiency:      state.totalAIDecisions > 0
          ? Math.round(state.assignments.reduce((s, a) => s + a.efficiencyScore, 0) / state.assignments.length)
          : 0,
        activeEmergencies:  state.emergencies.filter(e => e.status !== 'resolved').length,
        resolvedEmergencies: state.emergencies.filter(e => e.status === 'resolved').length,
        availableAmbulances: state.ambulances.filter(a => a.status === 'available').length,
        dispatchedAmbulances: state.ambulances.filter(a => a.status === 'dispatched').length,
      }
    };
  }

  return { init, triggerEmergency, toggleNetwork, resolveEmergency, subscribe, getSnapshot };

})();


