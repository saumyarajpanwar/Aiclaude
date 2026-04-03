

/**
 * RAKSHAK Lite — Data Module
 * Defines all static and initial resource data.
 * Grid is 10x10 representing a rural district.
 * Each cell = ~2km x 2km block.
 */

const RakshakData = (() => {

  // ── Ambulances ──────────────────────────────────────────────────────────────
  // status: 'available' | 'dispatched' | 'returning'
  // fuel: 0-100 (below 20 = critical, excluded from dispatch unless emergency)
  const AMBULANCES = [
    { id: 'AMB-01', name: 'Ambulance Alpha',  x: 1, y: 1, fuel: 90, status: 'available', speed: 1.2 },
    { id: 'AMB-02', name: 'Ambulance Bravo',  x: 4, y: 2, fuel: 75, status: 'available', speed: 1.0 },
    { id: 'AMB-03', name: 'Ambulance Charlie',x: 7, y: 1, fuel: 55, status: 'available', speed: 1.1 },
    { id: 'AMB-04', name: 'Ambulance Delta',  x: 2, y: 6, fuel: 88, status: 'available', speed: 0.9 },
    { id: 'AMB-05', name: 'Ambulance Echo',   x: 6, y: 7, fuel: 30, status: 'available', speed: 1.0 },
    { id: 'AMB-06', name: 'Ambulance Foxtrot',x: 9, y: 5, fuel: 95, status: 'available', speed: 1.3 },
  ];

  // ── Hospitals ────────────────────────────────────────────────────────────────
  // capacity: total beds
  // occupancy: currently occupied beds
  // speciality: key strength for severity matching
  // predictedLoad: short-term load forecast (0-1.0 scale)
  const HOSPITALS = [
    {
      id: 'HSP-01', name: 'District General Hospital', x: 2, y: 2,
      capacity: 100, occupancy: 40, speciality: 'general',
      predictedLoad: 0.45, emergencyBays: 8
    },
    {
      id: 'HSP-02', name: 'PHC Nandgaon', x: 5, y: 5,
      capacity: 40,  occupancy: 28, speciality: 'trauma',
      predictedLoad: 0.72, emergencyBays: 4
    },
    {
      id: 'HSP-03', name: 'Community Health Centre Raipur', x: 8, y: 3,
      capacity: 60,  occupancy: 18, speciality: 'cardiac',
      predictedLoad: 0.33, emergencyBays: 6
    },
    {
      id: 'HSP-04', name: 'Taluka Hospital Devpur', x: 3, y: 8,
      capacity: 80,  occupancy: 55, speciality: 'general',
      predictedLoad: 0.70, emergencyBays: 5
    },
    {
      id: 'HSP-05', name: 'Rural Wellness Centre', x: 8, y: 8,
      capacity: 25,  occupancy: 8,  speciality: 'general',
      predictedLoad: 0.35, emergencyBays: 2
    },
  ];

  // ── Police Units ─────────────────────────────────────────────────────────────
  // zone: 2x2 grid zones they cover
  // status: 'available' | 'deployed' | 'responding'
  const POLICE_UNITS = [
    { id: 'POL-01', name: 'Patil Squad',   x: 0, y: 0, zoneX: [0,4], zoneY: [0,4], status: 'available' },
    { id: 'POL-02', name: 'Sharma Squad',  x: 5, y: 0, zoneX: [4,7], zoneY: [0,4], status: 'available' },
    { id: 'POL-03', name: 'Verma Squad',   x: 0, y: 5, zoneX: [0,4], zoneY: [4,9], status: 'available' },
    { id: 'POL-04', name: 'Singh Squad',   x: 5, y: 5, zoneX: [4,9], zoneY: [4,9], status: 'available' },
    { id: 'POL-05', name: 'Kumar Squad',   x: 8, y: 0, zoneX: [7,9], zoneY: [0,4], status: 'available' },
  ];

  // ── Emergency Types ──────────────────────────────────────────────────────────
  // severity: 1 (minor) → 5 (critical)
  // needsPolice: whether law enforcement required
  const EMERGENCY_TYPES = [
    { type: 'cardiac_arrest',  label: 'Cardiac Arrest',    severity: 5, needsPolice: false, icon: '❤️‍🔥' },
    { type: 'road_accident',   label: 'Road Accident',     severity: 4, needsPolice: true,  icon: '🚗' },
    { type: 'fire_casualty',   label: 'Fire & Burn',       severity: 4, needsPolice: true,  icon: '🔥' },
    { type: 'snake_bite',      label: 'Snake Bite',        severity: 3, needsPolice: false, icon: '🐍' },
    { type: 'childbirth',      label: 'Emergency Childbirth', severity: 3, needsPolice: false, icon: '👶' },
    { type: 'assault',         label: 'Physical Assault',  severity: 3, needsPolice: true,  icon: '⚠️' },
    { type: 'drowning',        label: 'Drowning',          severity: 4, needsPolice: false, icon: '🌊' },
    { type: 'fall_injury',     label: 'Fall/Fracture',     severity: 2, needsPolice: false, icon: '🦴' },
    { type: 'poisoning',       label: 'Poisoning',         severity: 4, needsPolice: true,  icon: '☠️' },
    { type: 'fever_critical',  label: 'High Fever/Seizure',severity: 3, needsPolice: false, icon: '🤒' },
  ];

  // ── Village Names for realism ─────────────────────────────────────────────
  const VILLAGES = [
    'Bhosari', 'Nandgaon', 'Raipur', 'Devpur', 'Kolwadi',
    'Shirsoli', 'Pargaon', 'Vagholi', 'Manjari', 'Uruli Kanchan',
    'Koregaon', 'Supe', 'Malthan', 'Nimgaon', 'Kesnand',
    'Wadgaon', 'Khamgaon', 'Shendurni', 'Pathardi', 'Jarud'
  ];

  return { AMBULANCES, HOSPITALS, POLICE_UNITS, EMERGENCY_TYPES, VILLAGES };
})();
