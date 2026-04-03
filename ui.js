/**
 * RAKSHAK Lite — UI Module
 *
 * Handles all DOM manipulation, rendering, and user interactions.
 * Pure presentation layer — no business logic here.
 * Subscribes to engine events and re-renders reactively.
 */

const RakshakUI = (() => {

  // ── DOM References ────────────────────────────────────────────────────────────
  const $ = id => document.getElementById(id);

  // ── Initialize UI ─────────────────────────────────────────────────────────────
  function init() {
    // Subscribe to engine events
    RakshakEngine.subscribe(handleEngineEvent);

    // Bind controls
    $('btn-simulate').addEventListener('click', () => RakshakSimulation.triggerRandom());
    $('btn-demo').addEventListener('click', () => {
      RakshakEngine.init();
      RakshakSimulation.stop();
      setTimeout(() => RakshakSimulation.runDemoScript(), 300);
      showToast('🎬 Demo sequence started!', 'info');
    });
    $('btn-toggle-network').addEventListener('click', () => {
      const online = RakshakEngine.toggleNetwork();
      updateNetworkBadge(online);
      showToast(online ? '📡 Network RESTORED — syncing...' : '📵 Network OFFLINE — queueing events', online ? 'success' : 'warning');
    });
    $('btn-stress').addEventListener('click', () => {
      RakshakSimulation.stressTest(5);
      showToast('🔥 Stress test: 5 simultaneous emergencies!', 'warning');
    });
    $('btn-reset').addEventListener('click', () => {
      RakshakSimulation.stop();
      RakshakEngine.init();
      renderAll(RakshakEngine.getSnapshot());
      showToast('🔄 System reset', 'info');
    });

    // Render initial state
    renderAll(RakshakEngine.getSnapshot());
  }

  // ── Event Router ──────────────────────────────────────────────────────────────
  function handleEngineEvent(event, payload) {
    switch (event) {
      case 'init':
        renderAll(payload);
        break;
      case 'emergency_created':
        prependEmergencyCard(payload);
        pulseGrid(payload.x, payload.y, 'emergency');
        break;
      case 'queued_offline':
        updateQueueBadge(payload.queueLength);
        showToast(`📵 Queued offline: ${payload.emergency.typeLabel}`, 'warning');
        break;
      case 'emergency_assigned':
        updateEmergencyCard(payload.emergency);
        prependAssignmentLog(payload.decision);
        updateResourcePanel(RakshakEngine.getSnapshot());
        updateMetrics(RakshakEngine.getSnapshot().metrics);
        updateAIPanel(payload.decision);
        highlightDecision(payload);
        break;
      case 'assignment_logged':
        // handled in emergency_assigned
        break;
      case 'network_changed':
        updateNetworkBadge(payload);
        break;
      case 'sync_started':
        showToast(`🔄 Syncing ${payload.count} queued emergencies...`, 'info');
        updateQueueBadge(0);
        break;
      case 'sync_complete':
        showToast(`✅ Sync complete — ${payload.count} emergencies processed`, 'success');
        break;
      case 'resource_updated':
        updateResourcePanel(RakshakEngine.getSnapshot());
        break;
      case 'state_updated':
        updateMetrics(payload.metrics);
        updateResourcePanel(payload);
        break;
      case 'emergency_resolved':
        updateEmergencyCard(payload);
        break;
    }
  }

  // ── Full Render ───────────────────────────────────────────────────────────────
  function renderAll(snapshot) {
    updateNetworkBadge(snapshot.isOnline);
    updateMetrics(snapshot.metrics);
    updateResourcePanel(snapshot);
    renderGrid(snapshot);
    $('emergency-feed').innerHTML = '';
    $('assignment-log').innerHTML = '';
    $('ai-panel-content').innerHTML = '<div class="ai-placeholder">🧠 Waiting for first emergency...</div>';
    updateQueueBadge(snapshot.pendingQueue.length);
  }

  // ── Network Badge ─────────────────────────────────────────────────────────────
  function updateNetworkBadge(isOnline) {
    const badge  = $('network-badge');
    const btn    = $('btn-toggle-network');
    badge.textContent = isOnline ? '📡 ONLINE' : '📵 OFFLINE';
    badge.className   = 'network-badge ' + (isOnline ? 'online' : 'offline');
    btn.textContent   = isOnline ? '⚡ Go Offline' : '📡 Restore Network';
    btn.className     = 'btn btn-network ' + (isOnline ? 'btn-danger' : 'btn-success');
  }

  // ── Queue Badge ───────────────────────────────────────────────────────────────
  function updateQueueBadge(count) {
    const badge = $('queue-count');
    badge.textContent = count;
    badge.style.display = count > 0 ? 'inline-flex' : 'none';
  }

  // ── Metrics Panel ─────────────────────────────────────────────────────────────
  function updateMetrics(m) {
    $('metric-time-saved').textContent      = m.totalTimeSaved + ' min';
    $('metric-ai-decisions').textContent    = m.totalAIDecisions;
    $('metric-ai-response').textContent     = m.avgAIResponse + ' min';
    $('metric-naive-response').textContent  = m.avgNaiveResponse + ' min';
    $('metric-efficiency').textContent      = m.avgEfficiency + '%';
    $('metric-active').textContent          = m.activeEmergencies;
    $('metric-resolved').textContent        = m.resolvedEmergencies;
    $('metric-ambulances').textContent      = m.availableAmbulances + '/' + RakshakData.AMBULANCES.length;

    // Update efficiency bar
    const bar = $('efficiency-bar-fill');
    if (bar) {
      bar.style.width = m.avgEfficiency + '%';
      bar.style.background = m.avgEfficiency > 75 ? '#00d4aa'
        : m.avgEfficiency > 50 ? '#f59e0b' : '#ef4444';
    }
  }

  // ── Resource Panel ────────────────────────────────────────────────────────────
  function updateResourcePanel(snapshot) {
    // Ambulances
    const ambContainer = $('resource-ambulances');
    ambContainer.innerHTML = snapshot.ambulances.map(a => `
      <div class="resource-item ${a.status}">
        <div class="resource-header">
          <span class="resource-icon">🚑</span>
          <span class="resource-name">${a.name}</span>
          <span class="status-dot ${a.status}"></span>
        </div>
        <div class="resource-details">
          <span class="detail-chip">⛽ ${a.fuel}%</span>
          <span class="detail-chip">📍 (${a.x},${a.y})</span>
          <span class="detail-chip status-chip-${a.status}">${a.status.toUpperCase()}</span>
        </div>
        <div class="fuel-bar"><div class="fuel-fill" style="width:${a.fuel}%;background:${a.fuel < 20 ? '#ef4444' : a.fuel < 50 ? '#f59e0b' : '#00d4aa'}"></div></div>
      </div>
    `).join('');

    // Hospitals
    const hospContainer = $('resource-hospitals');
    hospContainer.innerHTML = snapshot.hospitals.map(h => {
      const pct = Math.round((h.occupancy / h.capacity) * 100);
      const color = pct > 85 ? '#ef4444' : pct > 65 ? '#f59e0b' : '#00d4aa';
      return `
        <div class="resource-item">
          <div class="resource-header">
            <span class="resource-icon">🏥</span>
            <span class="resource-name">${h.name}</span>
          </div>
          <div class="resource-details">
            <span class="detail-chip">🛏️ ${h.occupancy}/${h.capacity}</span>
            <span class="detail-chip">📊 Pred: ${Math.round(h.predictedLoad * 100)}%</span>
            <span class="detail-chip">🚨 ${h.emergencyBays} bays</span>
          </div>
          <div class="capacity-bar">
            <div class="capacity-fill" style="width:${pct}%;background:${color}"></div>
          </div>
          <div class="load-label">${pct}% full — ${h.speciality}</div>
        </div>
      `;
    }).join('');

    // Police
    const polContainer = $('resource-police');
    polContainer.innerHTML = snapshot.police.map(p => `
      <div class="resource-item ${p.status}">
        <div class="resource-header">
          <span class="resource-icon">🚔</span>
          <span class="resource-name">${p.name}</span>
          <span class="status-dot ${p.status}"></span>
        </div>
        <div class="resource-details">
          <span class="detail-chip">📍 (${p.x},${p.y})</span>
          <span class="detail-chip">Zone (${p.zoneX[0]}-${p.zoneX[1]}, ${p.zoneY[0]}-${p.zoneY[1]})</span>
          <span class="detail-chip status-chip-${p.status}">${p.status.toUpperCase()}</span>
        </div>
      </div>
    `).join('');
  }

  // ── Emergency Feed Card ───────────────────────────────────────────────────────
  function prependEmergencyCard(emergency) {
    const feed = $('emergency-feed');
    const card = document.createElement('div');
    card.id = 'emg-' + emergency.id;
    card.className = 'emergency-card pending new-flash';
    card.innerHTML = buildEmergencyCardHTML(emergency);
    feed.insertBefore(card, feed.firstChild);

    // Remove animation class after play
    setTimeout(() => card.classList.remove('new-flash'), 600);
  }

  function buildEmergencyCardHTML(e) {
    const severityStars = '★'.repeat(e.severity) + '☆'.repeat(5 - e.severity);
    const time = new Date(e.timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const statusLabel = {
      pending:  '⏳ Pending',
      queued:   '📵 Queued (Offline)',
      assigned: '✅ Assigned',
      resolved: '✔️ Resolved',
    }[e.status] || e.status;

    return `
      <div class="emg-header">
        <span class="emg-icon">${e.icon}</span>
        <div class="emg-info">
          <div class="emg-title">${e.typeLabel}</div>
          <div class="emg-meta">${e.village} · Grid(${e.x},${e.y}) · ${time}</div>
        </div>
        <div class="emg-right">
          <div class="severity-badge sev-${e.severity}">${severityStars}</div>
          <div class="emg-status ${e.status}">${statusLabel}</div>
        </div>
      </div>
    `;
  }

  function updateEmergencyCard(emergency) {
    const card = $('emg-' + emergency.id);
    if (card) {
      card.className = 'emergency-card ' + emergency.status + ' update-flash';
      card.innerHTML = buildEmergencyCardHTML(emergency);
      setTimeout(() => card.classList.remove('update-flash'), 600);
    }
  }

  // ── Assignment Log ────────────────────────────────────────────────────────────
  function prependAssignmentLog(decision) {
    const log = $('assignment-log');
    const entry = document.createElement('div');
    entry.className = 'log-entry new-flash';

    const syncBadge = decision.syncedFromOffline
      ? '<span class="sync-badge">📡 SYNCED</span>'
      : '';

    entry.innerHTML = `
      <div class="log-header">
        <span class="log-id">${decision.emergencyId || 'EMG'}</span>
        ${syncBadge}
        <span class="log-time">${new Date().toLocaleTimeString('en-IN')}</span>
      </div>
      <div class="log-row">
        ${decision.ambulance ? `<span class="log-chip amb">🚑 ${decision.ambulance.name}</span>` : '<span class="log-chip err">🚑 None</span>'}
        ${decision.hospital  ? `<span class="log-chip hsp">🏥 ${decision.hospital.name}</span>`  : '<span class="log-chip err">🏥 None</span>'}
        ${decision.police    ? `<span class="log-chip pol">🚔 ${decision.police.name}</span>`    : ''}
      </div>
      <div class="log-metrics">
        <span class="log-metric green">AI: ${decision.aiResponseTime}m</span>
        <span class="log-metric red">Naive: ${decision.naiveResponseTime}m</span>
        <span class="log-metric gold">Saved: +${decision.timeSaved}m</span>
        <span class="log-metric blue">Score: ${decision.efficiencyScore}%</span>
      </div>
    `;
    log.insertBefore(entry, log.firstChild);
    setTimeout(() => entry.classList.remove('new-flash'), 600);
  }

  // ── AI Reasoning Panel ────────────────────────────────────────────────────────
  function updateAIPanel(decision) {
    const panel = $('ai-panel-content');
    const log = decision.decisionLog || [];
    panel.innerHTML = `
      <div class="ai-log">
        ${log.map(line => {
          if (line === '') return '<div class="ai-spacer"></div>';
          const cls = line.startsWith('✅') ? 'ai-selected'
            : line.startsWith('❌') ? 'ai-rejected'
            : line.startsWith('⚠️') ? 'ai-warning'
            : line.startsWith('🧠') ? 'ai-header'
            : line.startsWith('📊') || line.startsWith('🚑') || line.startsWith('🚔') ? 'ai-section'
            : 'ai-line';
          return `<div class="ai-log-line ${cls}">${escapeHTML(line)}</div>`;
        }).join('')}
      </div>
      <div class="ai-scores">
        <div class="score-box">
          <div class="score-label">Hospital Score</div>
          <div class="score-value" style="color:${decision.hospitalScore > 70 ? '#00d4aa' : decision.hospitalScore > 40 ? '#f59e0b' : '#ef4444'}">${decision.hospitalScore}</div>
        </div>
        <div class="score-box">
          <div class="score-label">Ambulance Score</div>
          <div class="score-value" style="color:${decision.ambulanceScore > 70 ? '#00d4aa' : decision.ambulanceScore > 40 ? '#f59e0b' : '#ef4444'}">${decision.ambulanceScore}</div>
        </div>
        <div class="score-box">
          <div class="score-label">Time Saved</div>
          <div class="score-value" style="color:#fbbf24">+${decision.timeSaved}m</div>
        </div>
        <div class="score-box">
          <div class="score-label">Efficiency</div>
          <div class="score-value" style="color:#a78bfa">${decision.efficiencyScore}%</div>
        </div>
      </div>
    `;
  }

  // ── Grid Renderer ─────────────────────────────────────────────────────────────
  function renderGrid(snapshot) {
    const grid = $('map-grid');
    if (!grid) return;
    grid.innerHTML = '';

    // Create 10x10 cells
    for (let y = 0; y < 10; y++) {
      for (let x = 0; x < 10; x++) {
        const cell = document.createElement('div');
        cell.className = 'grid-cell';
        cell.id = `cell-${x}-${y}`;

        // Check for resources at this location
        const amb  = snapshot.ambulances.find(a => a.x === x && a.y === y);
        const hosp = snapshot.hospitals.find(h => h.x === x && h.y === y);
        const pol  = snapshot.police.find(p => p.x === x && p.y === y);

        if (hosp) {
          const pct = hosp.occupancy / hosp.capacity;
          cell.classList.add('has-hospital');
          cell.innerHTML = `<span class="grid-icon" title="${hosp.name}">🏥</span>`;
          cell.style.borderColor = pct > 0.85 ? '#ef4444' : pct > 0.65 ? '#f59e0b' : '#00d4aa';
        } else if (amb) {
          cell.classList.add('has-ambulance');
          cell.innerHTML = `<span class="grid-icon" title="${amb.name}">🚑</span>`;
        } else if (pol) {
          cell.classList.add('has-police');
          cell.innerHTML = `<span class="grid-icon" title="${pol.name}">🚔</span>`;
        }

        grid.appendChild(cell);
      }
    }
  }

  // ── Grid Pulse Animation ──────────────────────────────────────────────────────
  function pulseGrid(x, y, type) {
    const cell = $(`cell-${x}-${y}`);
    if (!cell) return;

    // Show emergency icon temporarily
    const prev = cell.innerHTML;
    cell.innerHTML = `<span class="grid-icon pulse-icon">🆘</span>`;
    cell.classList.add('emergency-pulse');

    setTimeout(() => {
      cell.innerHTML = prev;
      cell.classList.remove('emergency-pulse');
    }, 3000);
  }

  // ── Highlight Decision ────────────────────────────────────────────────────────
  function highlightDecision({ emergency, decision }) {
    // Flash the assigned ambulance cell
    if (decision.ambulance) {
      const cell = $(`cell-${decision.ambulance.x}-${decision.ambulance.y}`);
      if (cell) {
        cell.classList.add('decision-flash-amb');
        setTimeout(() => cell.classList.remove('decision-flash-amb'), 2000);
      }
    }
    // Flash the assigned hospital cell
    if (decision.hospital) {
      const cell = $(`cell-${decision.hospital.x}-${decision.hospital.y}`);
      if (cell) {
        cell.classList.add('decision-flash-hosp');
        setTimeout(() => cell.classList.remove('decision-flash-hosp'), 2000);
      }
    }
  }

  // ── Toast Notifications ───────────────────────────────────────────────────────
  function showToast(message, type = 'info') {
    const container = $('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    container.appendChild(toast);

    requestAnimationFrame(() => {
      toast.classList.add('toast-visible');
      setTimeout(() => {
        toast.classList.remove('toast-visible');
        setTimeout(() => toast.remove(), 400);
      }, 3500);
    });
  }

  // ── Utility ───────────────────────────────────────────────────────────────────
  function escapeHTML(str) {
    return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }

  return { init };

})();


