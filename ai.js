
/**
 * RAKSHAK Lite — AI Decision Engine
 *
 * This module simulates AI-driven resource allocation using a
 * multi-factor priority scoring model. It mimics what a trained
 * ML model would do: weigh multiple real-world variables and
 * return an optimized, explainable decision.
 *
 * SCORING PHILOSOPHY:
 *   score = Σ(weighted factors) — lower raw score = better candidate
 *   Final score is normalized to 0-100 for display (higher = better)
 */

const RakshakAI = (() => {

  // ── Weight Configuration ─────────────────────────────────────────────────────
  // Tuned for rural India context: distance & time matter most.
  // Hospital future load matters more than current occupancy.
  const WEIGHTS = {
    DISTANCE:         0.35,   // Physical proximity (most critical)
    SEVERITY_MATCH:   0.20,   // Hospital speciality vs emergency type
    FUTURE_LOAD:      0.20,   // Predicted hospital congestion
    CURRENT_LOAD:     0.10,   // Current occupancy ratio
    RESOURCE_HEALTH:  0.10,   // Ambulance fuel / condition
    RESPONSE_SPEED:   0.05,   // Ambulance speed factor
  };

  // ── Euclidean distance on grid ────────────────────────────────────────────────
  function gridDistance(x1, y1, x2, y2) {
    return Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
  }

  // ── Estimate travel time in minutes ──────────────────────────────────────────
  // Each grid unit ≈ 2km. Rural roads avg 30km/h → 4 min per unit.
  // Ambulance speed factor adjusts this.
  function estimateTravelTime(distance, speedFactor) {
    const BASE_MINUTES_PER_UNIT = 4;
    return (distance * BASE_MINUTES_PER_UNIT) / (speedFactor || 1.0);
  }

  // ── Severity → speciality matching ───────────────────────────────────────────
  // Returns 0 (perfect match) to 1 (mismatch) penalty
  function specialityMatchPenalty(emergencyType, hospitalSpeciality) {
    const MATCH_TABLE = {
      cardiac_arrest: { cardiac: 0, general: 0.3, trauma: 0.6, maternity: 0.9 },
      road_accident:  { trauma: 0, general: 0.2, cardiac: 0.5, maternity: 0.9 },
      fire_casualty:  { trauma: 0, general: 0.3, cardiac: 0.6, maternity: 0.9 },
      snake_bite:     { general: 0, trauma: 0.2, cardiac: 0.5, maternity: 0.8 },
      childbirth:     { maternity: 0, general: 0.3, trauma: 0.7, cardiac: 0.9 },
      assault:        { trauma: 0, general: 0.2, cardiac: 0.5, maternity: 0.9 },
      drowning:       { general: 0, trauma: 0.1, cardiac: 0.4, maternity: 0.9 },
      fall_injury:    { trauma: 0, general: 0.2, cardiac: 0.6, maternity: 0.9 },
      poisoning:      { general: 0, trauma: 0.2, cardiac: 0.5, maternity: 0.9 },
      fever_critical: { general: 0, cardiac: 0.3, trauma: 0.5, maternity: 0.7 },
    };
    const typeMap = MATCH_TABLE[emergencyType] || {};
    return typeMap[hospitalSpeciality] !== undefined ? typeMap[hospitalSpeciality] : 0.5;
  }

  // ── Hospital AI Score ─────────────────────────────────────────────────────────
  // Returns { score (0-100, higher=better), rawFactors, explanation[] }
  function scoreHospital(hospital, emergency) {
    const dist = gridDistance(emergency.x, emergency.y, hospital.x, hospital.y);
    const maxDist = 14.14; // max possible on 10x10 grid

    // Factor 1: Distance penalty (normalized 0-1, 0=close)
    const distanceFactor = dist / maxDist;

    // Factor 2: Speciality match penalty (0=perfect, 1=terrible)
    const specialityFactor = specialityMatchPenalty(emergency.type, hospital.speciality);

    // Factor 3: Future load (AI forecasting, not just current)
    // predictedLoad already 0-1
    const futureLoadFactor = hospital.predictedLoad;

    // Factor 4: Current occupancy ratio
    const currentLoadFactor = hospital.occupancy / hospital.capacity;

    // Factor 5: Emergency bay availability (inverted — fewer bays = higher penalty)
    const bayAvailability = 1 - Math.min(hospital.emergencyBays / 10, 1);

    // ── Composite Raw Score (lower = better candidate) ──────────────────────
    const rawScore = (
      distanceFactor     * WEIGHTS.DISTANCE +
      specialityFactor   * WEIGHTS.SEVERITY_MATCH +
      futureLoadFactor   * WEIGHTS.FUTURE_LOAD +
      currentLoadFactor  * WEIGHTS.CURRENT_LOAD +
      bayAvailability    * 0.10 // bay weight
    );

    // Convert to 0-100 display score (higher = better)
    const displayScore = Math.round((1 - rawScore) * 100);

    // ── Capacity check: hard reject if full ──────────────────────────────────
    const isFull = hospital.occupancy >= hospital.capacity;
    const finalScore = isFull ? -1 : displayScore;

    // ── Explanation generation ───────────────────────────────────────────────
    const travelTime = estimateTravelTime(dist, 1.0);
    const explanation = [];

    if (isFull) {
      explanation.push(`❌ CAPACITY FULL — ${hospital.name} rejected (${hospital.occupancy}/${hospital.capacity} beds)`);
    } else {
      explanation.push(`📍 Distance: ${dist.toFixed(1)} grid units (~${(dist * 2).toFixed(0)}km, ETA ≈ ${travelTime.toFixed(0)} min)`);
      explanation.push(`🏥 Speciality fit: ${(1 - specialityFactor) * 100 .toFixed(0)}% match for ${emergency.typeLabel}`);
      explanation.push(`📊 Predicted load in next 2hr: ${(futureLoadFactor * 100).toFixed(0)}% — ${futureLoadFactor > 0.7 ? 'HIGH RISK' : futureLoadFactor > 0.5 ? 'MODERATE' : 'LOW'}`);
      explanation.push(`🛏️ Current: ${hospital.occupancy}/${hospital.capacity} beds (${currentLoadFactor * 100 .toFixed(0)}% full), ${hospital.emergencyBays} emergency bays`);
    }

    return {
      hospitalId: hospital.id,
      score: finalScore,
      distance: dist,
      travelTime: travelTime.toFixed(0),
      explanation,
      factors: { distanceFactor, specialityFactor, futureLoadFactor, currentLoadFactor }
    };
  }

  // ── Ambulance AI Score ────────────────────────────────────────────────────────
  // Returns { score (0-100, higher=better), rawFactors, explanation[] }
  function scoreAmbulance(ambulance, emergency) {
    // Disqualify if dispatched
    if (ambulance.status === 'dispatched') {
      return { ambulanceId: ambulance.id, score: -1, explanation: ['❌ Currently dispatched to another emergency'] };
    }

    const dist = gridDistance(emergency.x, emergency.y, ambulance.x, ambulance.y);
    const maxDist = 14.14;

    // Factor 1: Distance (primary factor)
    const distanceFactor = dist / maxDist;

    // Factor 2: Fuel health (ambulances with <20% fuel are critically penalized)
    const fuelFactor = ambulance.fuel < 20
      ? 0.9  // near-critical penalty
      : 1 - (ambulance.fuel / 100); // lower fuel = higher penalty

    // Factor 3: Speed (higher speed = lower travel time = lower penalty)
    const speedFactor = 1 - Math.min(ambulance.speed / 1.5, 1);

    // ── Composite Raw Score ──────────────────────────────────────────────────
    const rawScore = (
      distanceFactor  * WEIGHTS.DISTANCE +
      fuelFactor      * WEIGHTS.RESOURCE_HEALTH +
      speedFactor     * WEIGHTS.RESPONSE_SPEED
    );

    const displayScore = Math.round((1 - rawScore) * 100);
    const travelTime = estimateTravelTime(dist, ambulance.speed);

    const explanation = [];
    if (ambulance.fuel < 20) {
      explanation.push(`⚠️ LOW FUEL WARNING: ${ambulance.fuel}% — penalized in scoring`);
    }
    explanation.push(`📍 Distance to emergency: ${dist.toFixed(1)} units (~${(dist * 2).toFixed(0)}km)`);
    explanation.push(`⏱️ Estimated arrival: ${travelTime.toFixed(0)} min at speed factor ${ambulance.speed}x`);
    explanation.push(`⛽ Fuel: ${ambulance.fuel}% — ${ambulance.fuel < 20 ? 'CRITICAL' : ambulance.fuel < 50 ? 'LOW' : 'ADEQUATE'}`);

    return {
      ambulanceId: ambulance.id,
      score: displayScore,
      distance: dist,
      travelTime: travelTime.toFixed(0),
      explanation,
      factors: { distanceFactor, fuelFactor, speedFactor }
    };
  }

  // ── Police Unit Scoring ───────────────────────────────────────────────────────
  function scorePolice(unit, emergency) {
    if (unit.status !== 'available') {
      return { unitId: unit.id, score: -1 };
    }

    // Check if emergency is in unit's primary zone
    const inZone = (
      emergency.x >= unit.zoneX[0] && emergency.x <= unit.zoneX[1] &&
      emergency.y >= unit.zoneY[0] && emergency.y <= unit.zoneY[1]
    );

    const dist = gridDistance(emergency.x, emergency.y, unit.x, unit.y);
    const zoneBonus = inZone ? 0.3 : 0; // in-zone units get priority

    const distanceFactor = dist / 14.14;
    const rawScore = distanceFactor - zoneBonus;
    const score = Math.round((1 - Math.max(rawScore, 0)) * 100);

    return {
      unitId: unit.id,
      score,
      distance: dist,
      inZone,
      travelTime: estimateTravelTime(dist, 1.0).toFixed(0)
    };
  }

  // ── MAIN DECISION FUNCTION ────────────────────────────────────────────────────
  /**
   * Takes an emergency event and available resources.
   * Returns the optimal assignment with full AI reasoning.
   *
   * @param {Object} emergency - { id, x, y, type, severity, typeLabel }
   * @param {Array}  ambulances - current state of all ambulances
   * @param {Array}  hospitals  - current state of all hospitals
   * @param {Array}  police     - current state of all police units
   * @returns {Object} assignment decision with reasoning
   */
  function decide(emergency, ambulances, hospitals, police) {
    const decisionLog = [];
    decisionLog.push(`🧠 AI ENGINE — Processing Emergency ${emergency.id}`);
    decisionLog.push(`   Type: ${emergency.typeLabel} | Severity: ${'★'.repeat(emergency.severity)}${'☆'.repeat(5 - emergency.severity)}`);
    decisionLog.push(`   Location: Grid (${emergency.x}, ${emergency.y}) — ${emergency.village}`);
    decisionLog.push('');

    // ── Score all hospitals ──────────────────────────────────────────────────
    const hospitalScores = hospitals
      .map(h => ({ ...scoreHospital(h, emergency), hospital: h }))
      .filter(s => s.score >= 0)
      .sort((a, b) => b.score - a.score);

    const bestHospital = hospitalScores[0];

    decisionLog.push('📊 HOSPITAL EVALUATION:');
    hospitalScores.forEach((hs, i) => {
      decisionLog.push(`   ${i === 0 ? '✅' : '  '} [${hs.score}pts] ${hs.hospital.name} — ETA ${hs.travelTime} min`);
    });
    if (!bestHospital) {
      decisionLog.push('   ❌ NO HOSPITALS AVAILABLE — Critical alert triggered!');
    } else {
      decisionLog.push('');
      decisionLog.push(`   SELECTED: ${bestHospital.hospital.name}`);
      bestHospital.explanation.forEach(e => decisionLog.push(`   ${e}`));
    }
    decisionLog.push('');

    // ── Score all ambulances ─────────────────────────────────────────────────
    const ambulanceScores = ambulances
      .map(a => ({ ...scoreAmbulance(a, emergency), ambulance: a }))
      .filter(s => s.score >= 0)
      .sort((a, b) => b.score - a.score);

    const bestAmbulance = ambulanceScores[0];

    decisionLog.push('🚑 AMBULANCE EVALUATION:');
    ambulanceScores.forEach((as, i) => {
      decisionLog.push(`   ${i === 0 ? '✅' : '  '} [${as.score}pts] ${as.ambulance.name} — ${as.travelTime} min away`);
    });
    if (!bestAmbulance) {
      decisionLog.push('   ❌ NO AMBULANCES AVAILABLE');
    } else {
      decisionLog.push('');
      decisionLog.push(`   SELECTED: ${bestAmbulance.ambulance.name}`);
      bestAmbulance.explanation.forEach(e => decisionLog.push(`   ${e}`));
    }
    decisionLog.push('');

    // ── Score police if needed ───────────────────────────────────────────────
    const emergencyTypeDef = RakshakData.EMERGENCY_TYPES.find(e => e.type === emergency.type);
    let bestPolice = null;

    if (emergencyTypeDef && emergencyTypeDef.needsPolice) {
      const policeScores = police
        .map(p => ({ ...scorePolice(p, emergency), unit: p }))
        .filter(s => s.score >= 0)
        .sort((a, b) => b.score - a.score);

      bestPolice = policeScores[0];

      decisionLog.push('🚔 POLICE EVALUATION (required for this emergency type):');
      policeScores.forEach((ps, i) => {
        decisionLog.push(`   ${i === 0 ? '✅' : '  '} [${ps.score}pts] ${ps.unit.name}${ps.inZone ? ' [IN-ZONE]' : ''} — ${ps.travelTime} min`);
      });
      if (bestPolice) {
        decisionLog.push(`   SELECTED: ${bestPolice.unit.name}`);
      }
    } else {
      decisionLog.push('🚔 POLICE: Not required for this emergency type.');
    }

    // ── Naive comparison (for impact metrics) ───────────────────────────────
    // Naive = pick nearest ambulance + nearest hospital ignoring all other factors
    const naiveAmbulance = ambulances
      .filter(a => a.status === 'available')
      .map(a => ({ a, dist: gridDistance(emergency.x, emergency.y, a.x, a.y) }))
      .sort((x, y) => x.dist - y.dist)[0];

    const naiveHospital = hospitals
      .filter(h => h.occupancy < h.capacity)
      .map(h => ({ h, dist: gridDistance(emergency.x, emergency.y, h.x, h.y) }))
      .sort((x, y) => x.dist - y.dist)[0];

    const aiResponseTime = bestAmbulance
      ? parseFloat(bestAmbulance.travelTime)
      : 999;

    const naiveResponseTime = naiveAmbulance
      ? parseFloat(estimateTravelTime(naiveAmbulance.dist, naiveAmbulance.a.speed).toFixed(0))
      : 999;

    const timeSaved = Math.max(0, naiveResponseTime - aiResponseTime);

    // Efficiency = score of chosen vs max possible
    const maxPossibleScore = 100;
    const efficiencyScore = bestAmbulance
      ? Math.round((bestAmbulance.score / maxPossibleScore) * 100)
      : 0;

    return {
      emergencyId: emergency.id,
      hospital:    bestHospital   ? bestHospital.hospital   : null,
      ambulance:   bestAmbulance  ? bestAmbulance.ambulance : null,
      police:      bestPolice     ? bestPolice.unit         : null,
      hospitalScore:   bestHospital  ? bestHospital.score  : 0,
      ambulanceScore:  bestAmbulance ? bestAmbulance.score : 0,
      aiResponseTime,
      naiveResponseTime,
      timeSaved,
      efficiencyScore,
      decisionLog,
      hospitalExplanation:   bestHospital  ? bestHospital.explanation  : [],
      ambulanceExplanation:  bestAmbulance ? bestAmbulance.explanation : [],
    };
  }

  // ── Simulate future load drift ────────────────────────────────────────────────
  // Called after each assignment to update predictedLoad realisitically
  function updateHospitalForecast(hospital) {
    const loadRatio = hospital.occupancy / hospital.capacity;
    // Forecast drifts toward current load + small random variance
    const drift = (Math.random() - 0.3) * 0.05;
    hospital.predictedLoad = Math.min(0.99, Math.max(0.1, loadRatio + drift));
    return hospital;
  }

  return { decide, scoreHospital, scoreAmbulance, updateHospitalForecast, estimateTravelTime };

})();

