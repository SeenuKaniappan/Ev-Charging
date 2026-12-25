// EV Charging Tracker JavaScript

class EVChargingTracker {
    constructor(currentUser = null) {
        this.currentUser = currentUser;
        this.storageKey = this.getStorageKey();
        this.chargingSessions = this.loadData();
        this.init();
    }

    init() {
        this.bindEvents();
        this.updateDisplay();
        this.setDefaultDate();
    }

    bindEvents() {
        // Form submission
        document.getElementById('charging-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.addChargingSession();
        });

        // Export data
        document.getElementById('export-btn').addEventListener('click', () => {
            this.exportData();
        });

        // Clear all data
        document.getElementById('clear-data-btn').addEventListener('click', () => {
            this.clearAllData();
        });

        // Auto-calc from battery percentage (fallback)
        document.getElementById('start-battery').addEventListener('input', () => {
            this.calculateEnergyAddedFromBattery();
        });
        document.getElementById('end-battery').addEventListener('input', () => {
            this.calculateEnergyAddedFromBattery();
        });

        ['date','location'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.addEventListener('change', () => this.updateSessionPreview());
        });

        // Auto-calc duration from start/end time
        ['start-time','end-time'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.addEventListener('change', () => this.updateSessionPreview());
        });

        // Import data (CSV/XLSX)
        const importBtn = document.getElementById('import-btn');
        const importFile = document.getElementById('import-file');
        const templateBtn = document.getElementById('template-btn');
        const sessionBackupBtn = document.getElementById('session-backup-btn');
        const sessionRestoreBtn = document.getElementById('session-restore-btn');
        const sessionRestoreFile = document.getElementById('session-restore-file');
        if (importBtn && importFile) {
            importBtn.addEventListener('click', () => importFile.click());
            importFile.addEventListener('change', async (e) => {
                const file = e.target.files && e.target.files[0];
                await this.handleImportFile(file);
                // reset input so same file can be selected again
                importFile.value = '';
            });
        }
        if (templateBtn) {
            templateBtn.addEventListener('click', () => this.downloadTemplate());
        }
        if (sessionBackupBtn) {
            sessionBackupBtn.addEventListener('click', () => this.backupSessionsJSON());
        }
        if (sessionRestoreBtn && sessionRestoreFile) {
            sessionRestoreBtn.addEventListener('click', () => sessionRestoreFile.click());
            sessionRestoreFile.addEventListener('change', async (e) => {
                const file = e.target.files && e.target.files[0];
                await this.restoreSessionsJSON(file);
                sessionRestoreFile.value = '';
            });
        }
        this.bindInsightEvents();
    }

    isAuthenticated() {
        return !!this.currentUser;
    }

    setDefaultDate() {
        const today = new Date();
        const dateString = today.toISOString().split('T')[0];
        const startTime = today.toTimeString().split(' ')[0].substring(0, 5);

        document.getElementById('date').value = dateString;
        const st = document.getElementById('start-time');
        const et = document.getElementById('end-time');
        if (st) st.value = startTime;
        if (et) et.value = '';
        this.updateSessionPreview();
    }

    calculateEnergyAddedFromBattery() { this.updateSessionPreview(); }
    calculateFromMeter() { this.updateSessionPreview(); }
    calculateDuration() { this.updateSessionPreview(); }

    tariffForLocation(location) {
        const settings = this.getFeatureSettings();
        const value = String(location || 'Home').toLowerCase() === 'outside' ? Number(settings.outsideTariff) : Number(settings.homeTariff);
        return value > 0 ? value : 15;
    }

    computeSessionValues({ date, startTime, endTime, startBattery, endBattery, location }) {
        const settings = this.getFeatureSettings();
        const capacity = Number(settings.batteryKwh) > 0 ? Number(settings.batteryKwh) : 45;
        const tariff = this.tariffForLocation(location);
        const hasEnd = endTime && !isNaN(endBattery);
        const increase = hasEnd ? +(endBattery - startBattery).toFixed(2) : 0;
        const energyAdded = increase > 0 ? +((increase / 100) * capacity).toFixed(2) : 0;
        const cost = +(energyAdded * tariff).toFixed(2);
        const duration = (startTime && endTime) ? this.getDurationMinutes(date, startTime, endTime) : 0;
        return { increase, energyAdded, cost, duration, durationHours: +(duration / 60).toFixed(2),
                 costPerPercent: increase > 0 ? +(cost / increase).toFixed(2) : 0, tariff };
    }

    updateSessionPreview() {
        const el = document.getElementById('session-preview');
        if (!el) return;
        const v = (id) => document.getElementById(id)?.value;
        const startBattery = parseFloat(v('start-battery'));
        const endBattery = parseFloat(v('end-battery'));
        if (isNaN(startBattery) || isNaN(endBattery) || !v('end-time')) {
            el.textContent = 'Units, cost and duration are calculated automatically. Leave end time and end battery blank if still charging, then use Finish later.';
            return;
        }
        if (endBattery <= startBattery) { el.textContent = 'End battery % must be higher than start battery %.'; return; }
        const r = this.computeSessionValues({ date: v('date'), startTime: v('start-time'), endTime: v('end-time'), startBattery, endBattery, location: v('location') });
        el.textContent = `Battery increase ${r.increase}% · Units ${r.energyAdded.toFixed(2)} kWh · Cost ₹${r.cost.toFixed(2)} · Duration ${r.durationHours.toFixed(2)} hours · Cost per % ₹${r.costPerPercent.toFixed(2)}`;
    }

    getDurationMinutes(date, startTime, endTime) {
        const start = new Date(`${date}T${startTime}:00`);
        let end = new Date(`${date}T${endTime}:00`);
        if (end < start) end = new Date(end.getTime() + 24 * 60 * 60000);
        const diffMs = end - start;
        return Math.round(diffMs / 60000);
    }

    addChargingSession() {
        if (!this.isAuthenticated()) { this.showMessage('Please log in to add charging sessions.', 'error'); return; }
        const formData = new FormData(document.getElementById('charging-form'));
        const date = formData.get('date');
        const startTime = formData.get('start-time');
        const endTime = formData.get('end-time') || '';
        const location = formData.get('location') || 'Home';
        const startBattery = parseFloat(formData.get('start-battery'));
        const endRaw = formData.get('end-battery');
        const endBattery = endRaw === '' || endRaw === null ? NaN : parseFloat(endRaw);
        if ((endTime && isNaN(endBattery)) || (!endTime && !isNaN(endBattery))) {
            this.showMessage('Add both end time and end battery %, or leave both blank if still charging.', 'error'); return;
        }
        if (!isNaN(endBattery) && endBattery <= startBattery) {
            this.showMessage('End battery percentage must be higher than start battery percentage!', 'error'); return;
        }
        const settings = this.getFeatureSettings();
        const r = this.computeSessionValues({ date, startTime, endTime, startBattery, endBattery, location });
        const session = {
            id: Date.now(), date, startTime, endTime, location,
            chargerType: settings.chargerKw ? `${settings.chargerKw} kW` : '',
            startBattery, endBattery,
            meterStart: settings.meterReading === '' ? NaN : parseFloat(settings.meterReading),
            meterEnd: NaN, tariff: r.tariff,
            energyAdded: r.energyAdded, cost: r.cost, costPerPercent: r.costPerPercent,
            duration: r.duration, durationHours: r.durationHours, notes: ''
        };
        this.chargingSessions.unshift(session);
        this.saveData(); this.updateDisplay(); this.resetForm();
        this.showMessage(endTime ? 'Charging session added successfully!' : 'Charging started. Use Finish when charging is complete.', 'success');
    }

    deleteSession(id) {
        if (confirm('Are you sure you want to delete this charging session?')) {
            this.chargingSessions = this.chargingSessions.filter(session => session.id !== id);
            this.saveData();
            this.updateDisplay();
            this.showMessage('Charging session deleted successfully!', 'success');
        }
    }

    finishSession(id) {
        const session = this.chargingSessions.find(s => s.id === id);
        if (!session) return;
        const now = new Date();
        const hhmm = String(now.getHours()).padStart(2,'0') + ':' + String(now.getMinutes()).padStart(2,'0');
        const endTime = prompt('End time (HH:MM)', hhmm);
        if (!endTime) return;
        const endBattery = prompt('End battery %', '');
        if (endBattery === null || endBattery === '') return;
        const endBatteryNum = parseFloat(endBattery);
        if (isNaN(endBatteryNum) || endBatteryNum <= Number(session.startBattery)) {
            this.showMessage('End battery percentage must be higher than start battery percentage!', 'error'); return;
        }
        session.endTime = endTime;
        session.endBattery = endBatteryNum;
        const r = this.computeSessionValues({ date: session.date, startTime: session.startTime, endTime, startBattery: Number(session.startBattery), endBattery: endBatteryNum, location: session.location });
        session.energyAdded = r.energyAdded; session.cost = r.cost; session.costPerPercent = r.costPerPercent;
        session.tariff = r.tariff; session.duration = r.duration; session.durationHours = r.durationHours;
        this.saveData();
        this.updateDisplay();
        this.showMessage('Charging session finished!', 'success');
    }

    updateDisplay() {
        const authed = this.isAuthenticated();
        this.toggleUIForAuth(authed);
        if (!authed) {
            // Reset visible stats and show login prompt in history
            document.getElementById('total-sessions').textContent = 0;
            document.getElementById('total-energy').textContent = '0.00';
            document.getElementById('total-cost').textContent = `₹0.00`;
            const tdhEl = document.getElementById('total-duration-hours');
            if (tdhEl) tdhEl.textContent = `0.00 h`;
            const tbiEl = document.getElementById('total-battery-increase');
            if (tbiEl) tbiEl.textContent = `0%`;

            const tbody = document.getElementById('history-tbody');
            const noDataMessage = document.getElementById('no-data-message');
            if (tbody) tbody.innerHTML = '';
            if (noDataMessage) {
                noDataMessage.style.display = 'block';
                noDataMessage.querySelector('p').textContent = 'Please log in to view your charging history.';
            }
            this.renderInsights();
            return;
        }
        // Authenticated: normal render
        this.updateStatistics();
        this.updateHistory();
        this.renderInsights();
    }

    updateStatistics() {
        const totalSessions = this.chargingSessions.length;
        const totalEnergy = this.chargingSessions.reduce((sum, session) => sum + (session.energyAdded || 0), 0);
        const totalCost = this.chargingSessions.reduce((sum, session) => sum + (session.cost || 0), 0);
        const totalDuration = this.chargingSessions.reduce((sum, session) => sum + (session.duration || 0), 0);
        const totalDurationHours = totalDuration / 60;
        const totalBatteryIncrease = this.chargingSessions.reduce((sum, session) => {
            const sb = Number(session.startBattery);
            const eb = Number(session.endBattery);
            if (!isNaN(sb) && !isNaN(eb) && eb >= sb) {
                return sum + (eb - sb);
            }
            return sum;
        }, 0);
        const avgDuration = totalSessions > 0 ? totalDuration / totalSessions : 0;

        document.getElementById('total-sessions').textContent = totalSessions;
        document.getElementById('total-energy').textContent = totalEnergy.toFixed(2);
        document.getElementById('total-cost').textContent = `₹${totalCost.toFixed(2)}`;
        document.getElementById('avg-duration').textContent = `${Math.round(avgDuration)} min`;
        const tdhEl = document.getElementById('total-duration-hours');
        if (tdhEl) tdhEl.textContent = `${totalDurationHours.toFixed(2)} h`;
        const tbiEl = document.getElementById('total-battery-increase');
        if (tbiEl) tbiEl.textContent = `${totalBatteryIncrease.toFixed(0)}%`;
    }

    updateHistory() {
        const tbody = document.getElementById('history-tbody');
        const noDataMessage = document.getElementById('no-data-message');
        
        if (this.chargingSessions.length === 0) {
            tbody.innerHTML = '';
            noDataMessage.style.display = 'block';
            noDataMessage.querySelector('p').textContent = 'No charging sessions recorded yet. Add your first session above!';
            return;
        }

        noDataMessage.style.display = 'none';
        
        tbody.innerHTML = this.chargingSessions.map(session => {
            const hours = (session.durationHours ?? (session.duration ? (session.duration/60) : 0)) || 0;
            const energy = session.energyAdded || 0;
            const avgKw = hours > 0 ? (energy / hours) : 0;
            const startB = Number(session.startBattery);
            const endB = Number(session.endBattery);
            const deltaB = (!isNaN(startB) && !isNaN(endB)) ? (endB - startB) : 0;
            return `
            <tr class="fade-in">
                <td>${this.formatDate(session.date)}</td>
                <td>${session.startTime || ''}</td>
                <td>${session.endTime || 'Charging…'}</td>
                <td>${session.location}</td>
                <td>${session.startBattery}% → ${isNaN(endB) ? '…' : session.endBattery + '%'}</td>
                <td>${deltaB}%</td>
                <td>${(session.energyAdded || 0).toFixed(2)} kWh</td>
                <td>₹${(session.cost || 0).toFixed(2)}</td>
                <td>${session.duration} min</td>
                <td>${hours.toFixed(2)} h</td>
                <td>${avgKw.toFixed(2)}</td>
                <td>${deltaB > 0 ? '₹' + ((session.costPerPercent ?? ((session.cost || 0) / deltaB)) || 0).toFixed(2) : '—'}</td>
                <td>
                    ${session.endTime ? '' : `<button class="finish-btn" onclick="tracker.finishSession(${session.id})" title="Finish session">Finish</button>`}
                    <button class="delete-btn" onclick="tracker.deleteSession(${session.id})" title="Delete session">
                        <i class="fas fa-trash"></i>
                    </button>
                </td>
            </tr>
        `}).join('');
    }

    formatDate(dateString) {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    }

    resetForm() {
        document.getElementById('charging-form').reset();
        this.setDefaultDate();
    }

    toggleUIForAuth(authed) {
        // Disable/enable form fields and buttons based on auth state
        const form = document.getElementById('charging-form');
        if (form) {
            form.querySelectorAll('input, select, textarea, button[type="submit"]').forEach(el => {
                el.disabled = !authed;
            });
        }
        const idsToToggle = ['import-btn', 'template-btn', 'export-btn', 'clear-data-btn', 'petrol-price', 'petrol-mileage', 'ev-efficiency', 'reminder-enabled', 'reminder-days', 'reminder-battery-threshold', 'reminder-current-battery', 'reminder-notify-btn', 'setting-battery-kwh', 'setting-home-tariff', 'setting-outside-tariff', 'setting-charger-kw', 'setting-meter-reading'];
        idsToToggle.forEach(id => {
            const el = document.getElementById(id);
            if (el) el.disabled = !authed;
        });
    }

    showMessage(message, type) {
        // Remove existing messages
        const existingMessages = document.querySelectorAll('.success-message, .error-message');
        existingMessages.forEach(msg => msg.remove());

        // Create new message
        const messageDiv = document.createElement('div');
        messageDiv.className = `${type}-message show`;
        messageDiv.innerHTML = `
            <i class="fas fa-${type === 'success' ? 'check-circle' : 'exclamation-triangle'}"></i>
            <span>${message}</span>
        `;

        // Insert message at the top of the form section
        const formSection = document.querySelector('.form-section');
        formSection.insertBefore(messageDiv, formSection.firstChild);

        // Auto-hide after 5 seconds
        setTimeout(() => {
            messageDiv.remove();
        }, 5000);
    }

    exportData() {
        if (this.chargingSessions.length === 0) {
            this.showMessage('No data to export!', 'error');
            return;
        }

        const csvContent = this.generateCSV();
        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = `ev-charging-data-${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);

        this.showMessage('Data exported successfully!', 'success');
    }

    generateCSV() {
        const headers = [
            'Date', 'Start Time', 'End Time', 'Location', 'Charger Type', 'Start Battery %',
            'End Battery %', 'Battery Δ%','Initial Meter (kWh)', 'End Meter (kWh)', 'Tariff (₹/kWh)',
            'Energy Added (kWh)', 'Cost (₹)', 'Duration (min)', 'Duration (hours)', 'Avg kW', 'Notes'
        ];

        const rows = this.chargingSessions.map(session => {
            const hours = (session.durationHours ?? (session.duration ? (session.duration/60) : ''));
            const energy = session.energyAdded ?? '';
            const avgKw = (hours && energy) ? (Number(hours) > 0 ? (Number(energy) / Number(hours)) : 0) : '';
            const startB = Number(session.startBattery);
            const endB = Number(session.endBattery);
            const deltaB = (!isNaN(startB) && !isNaN(endB)) ? (endB - startB) : '';
            return [
                session.date,
                session.startTime || '',
                session.endTime || '',
                session.location,
                session.chargerType,
                session.startBattery,
                session.endBattery,
                deltaB,
                session.meterStart ?? '',
                session.meterEnd ?? '',
                session.tariff ?? '',
                energy,
                session.cost ?? '',
                session.duration,
                hours,
                avgKw === '' ? '' : avgKw.toFixed(2),
                `"${(session.notes || '').replace(/\"/g, '\"\"')}"`
            ];
        });

        return [headers, ...rows].map(row => row.join(',')).join('\n');
    }

    backupSessionsJSON() {
        if (!this.isAuthenticated()) { this.showMessage('Please log in first.', 'error'); return; }
        const blob = new Blob([JSON.stringify(this.chargingSessions, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `ev-sessions-${this.currentUser}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        this.showMessage('Sessions backup downloaded.', 'success');
    }

    async restoreSessionsJSON(file) {
        if (!this.isAuthenticated()) { this.showMessage('Please log in first.', 'error'); return; }
        if (!file) return;
        try {
            const text = await file.text();
            const data = JSON.parse(text);
            if (!Array.isArray(data)) throw new Error('Invalid sessions JSON');
            // Basic sanity check: objects with at least date
            const cleaned = data
                .filter(s => s && typeof s === 'object' && s.date)
                .map(s => ({ ...s, id: s.id || (Date.now() + Math.floor(Math.random()*100000)) }));
            this.chargingSessions = cleaned;
            this.saveData();
            this.updateDisplay();
            this.showMessage(`Restored ${cleaned.length} session(s).`, 'success');
        } catch (e) {
            this.showMessage('Failed to restore sessions JSON.', 'error');
        }
    }

    // ----------------------------
    // Import (CSV / Excel)
    // ----------------------------
    downloadTemplate() {
        const headers = [
            'Date', 'Start Time', 'End Time', 'Location', 'Charger Type', 'Start Battery %',
            'End Battery %', 'Battery Δ%','Initial Meter (kWh)', 'End Meter (kWh)', 'Tariff (₹/kWh)',
            'Energy Added (kWh)', 'Cost (₹)', 'Duration (min)', 'Duration (hours)', 'Avg kW', 'Notes'
        ];
        const example = [
            new Date().toISOString().split('T')[0], '22:00', '23:30', 'Home Garage', '7.2 kW',
            20, 80, 60, 1250.00, 1261.30, 8.0, 11.3, 90.40, 90, 1.5, 7.53, 'Imported sample row'
        ];
        const csv = [headers.join(','), example.join(',')].join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'ev-charging-template.csv';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    async handleImportFile(file) {
        try {
            if (!file) return;
            // Use SheetJS for both CSV and XLSX for robust parsing
            const arrayBuffer = await file.arrayBuffer();
            const isText = /\.csv$/i.test(file.name);
            let workbook;
            if (isText) {
                const decoder = new TextDecoder('utf-8');
                const text = decoder.decode(arrayBuffer);
                if (typeof XLSX === 'undefined') {
                    this.showMessage('Import failed: XLSX library not loaded', 'error');
                    return;
                }
                workbook = XLSX.read(text, { type: 'string' });
            } else {
                if (typeof XLSX === 'undefined') {
                    this.showMessage('Import failed: XLSX library not loaded', 'error');
                    return;
                }
                workbook = XLSX.read(arrayBuffer, { type: 'array' });
            }

            const newSessions = this.parseWorkbook(workbook);
            if (newSessions.length === 0) {
                this.showMessage('No valid rows found to import.', 'error');
                return;
            }

            // Merge: add to beginning
            this.chargingSessions = [...newSessions, ...this.chargingSessions];
            this.saveData();
            this.updateDisplay();
            this.showMessage(`Imported ${newSessions.length} session(s) successfully!`, 'success');
        } catch (err) {
            console.error('Import error:', err);
            this.showMessage('Failed to import file. Please check format.', 'error');
        }
    }

    parseWorkbook(workbook) {
        const sheetName = workbook.SheetNames[0];
        if (!sheetName) return [];
        const ws = workbook.Sheets[sheetName];
        if (!ws) return [];
        const rows = XLSX.utils.sheet_to_json(ws, { defval: '', raw: false });
        const sessions = [];
        for (const row of rows) {
            const mapped = this.mapRowKeys(row);
            const session = this.makeSessionFromRow(mapped);
            if (session) sessions.push(session);
        }
        return sessions;
    }

    mapRowKeys(row) {
        // Normalize keys: lowercase, remove non-alphanumerics
        const norm = {};
        for (const k of Object.keys(row)) {
            const nk = k.toLowerCase().replace(/[^a-z0-9]+/g, '');
            norm[nk] = row[k];
        }
        return norm;
    }

    makeSessionFromRow(r) {
        // Expected keys (normalized from export headers)
        // date, starttime, endtime, location, chargertype, startbattery, endbattery, battery,
        // initialmeterkwh, endmeterkwh, tariffkwh, energyaddedkwh, cost, durationmin, durationhours, avgkw, notes
        const date = this.safeString(r.date) || this.safeString(r["date"]);
        if (!date) return null;

        const startTime = this.safeString(r.starttime);
        const endTime = this.safeString(r.endtime);
        const location = this.safeString(r.location) || 'Unknown';
        const chargerType = this.safeString(r.chargertype) || '';
        const startBattery = this.coerceNumber(r.startbattery);
        const endBattery = this.coerceNumber(r.endbattery);
        let meterStart = this.coerceNumber(r.initialmeterkwh);
        let meterEnd = this.coerceNumber(r.endmeterkwh);
        let tariff = this.coerceNumber(r.tariffkwh);
        if (isNaN(tariff)) tariff = this.coerceNumber(r.tariff);
        let energyAdded = this.coerceNumber(r.energyaddedkwh);
        let cost = this.coerceNumber(r.cost);
        let duration = this.coerceNumber(r.durationmin);
        let durationHours = this.coerceNumber(r.durationhours);

        // Compute energy from meter if not present
        if ((isNaN(energyAdded) || energyAdded === null) && !isNaN(meterStart) && !isNaN(meterEnd) && meterEnd >= meterStart) {
            energyAdded = +(meterEnd - meterStart).toFixed(2);
        }

        // Compute cost if missing
        if ((isNaN(cost) || cost === null) && !isNaN(energyAdded) && !isNaN(tariff)) {
            cost = +(energyAdded * tariff).toFixed(2);
        }

        // Compute duration if times provided
        if ((isNaN(duration) || duration === null) && startTime && endTime) {
            const mins = this.getDurationMinutes(date, startTime, endTime);
            if (mins >= 0) duration = mins;
        }
        // Compute hours if missing
        if ((isNaN(durationHours) || durationHours === null) && !isNaN(duration)) {
            durationHours = +(duration / 60).toFixed(2);
        }

        const session = {
            id: Date.now() + Math.floor(Math.random() * 100000),
            date,
            startTime: startTime || '',
            endTime: endTime || '',
            location,
            chargerType,
            startBattery: isNaN(startBattery) ? '' : Number(startBattery),
            endBattery: isNaN(endBattery) ? '' : Number(endBattery),
            meterStart: isNaN(meterStart) ? '' : Number(meterStart),
            meterEnd: isNaN(meterEnd) ? '' : Number(meterEnd),
            tariff: isNaN(tariff) ? '' : Number(tariff),
            energyAdded: isNaN(energyAdded) ? 0 : Number(energyAdded),
            cost: isNaN(cost) ? 0 : Number(cost),
            duration: isNaN(duration) ? 0 : Number(duration),
            durationHours: isNaN(durationHours) ? undefined : Number(durationHours),
            notes: this.safeString(r.notes) || ''
        };

        return session;
    }

    coerceNumber(v) {
        if (v === undefined || v === null || v === '') return NaN;
        if (typeof v === 'number') return v;
        const s = String(v).replace(/[^0-9.+-]/g, '');
        const n = parseFloat(s);
        return isNaN(n) ? NaN : n;
    }

    safeString(v) {
        if (v === undefined || v === null) return '';
        return String(v).trim();
    }

    clearAllData() {
        if (this.chargingSessions.length === 0) {
            this.showMessage('No data to clear!', 'error');
            return;
        }

        if (confirm('Are you sure you want to delete all charging sessions? This action cannot be undone!')) {
            this.chargingSessions = [];
            this.saveData();
            this.updateDisplay();
            this.showMessage('All data cleared successfully!', 'success');
        }
    }

    // ---- Insights: monthly chart, petrol comparison, charging reminder ----
    getFeatureSettings() {
        const defaults = {
            petrolPrice: 102, petrolMileage: 15, evEfficiency: 6,
            reminderEnabled: true, reminderDays: 3, batteryThreshold: 20,
            currentBattery: '', lastNotifiedDate: '', batteryKwh: 45, homeTariff: 15, outsideTariff: 15, chargerKw: 3.3, meterReading: ''
        };
        try {
            const raw = localStorage.getItem(`evFeatureSettings:${this.currentUser || 'guest'}`);
            return { ...defaults, ...(raw ? JSON.parse(raw) : {}) };
        } catch (error) {
            return defaults;
        }
    }

    saveFeatureSettings(partial) {
        try {
            const next = { ...this.getFeatureSettings(), ...partial };
            localStorage.setItem(`evFeatureSettings:${this.currentUser || 'guest'}`, JSON.stringify(next));
            return next;
        } catch (error) {
            console.error('Error saving feature settings:', error);
            return this.getFeatureSettings();
        }
    }

    bindInsightEvents() {
        const settings = this.getFeatureSettings();
        const setVal = (id, value) => { const el = document.getElementById(id); if (el) el.value = value; };
        setVal('petrol-price', settings.petrolPrice);
        setVal('petrol-mileage', settings.petrolMileage);
        setVal('ev-efficiency', settings.evEfficiency);
        setVal('reminder-enabled', settings.reminderEnabled ? 'on' : 'off');
        setVal('reminder-days', settings.reminderDays);
        setVal('reminder-battery-threshold', settings.batteryThreshold);
        setVal('reminder-current-battery', settings.currentBattery);
        setVal('setting-battery-kwh', settings.batteryKwh);
        setVal('setting-home-tariff', settings.homeTariff);
        setVal('setting-outside-tariff', settings.outsideTariff);
        setVal('setting-charger-kw', settings.chargerKw);
        setVal('setting-meter-reading', settings.meterReading);

        // Bind once only: a new tracker is created on user switch, so handlers
        // delegate to the current global tracker instead of capturing `this`.
        const bindOnce = (id, event, handler) => {
            const el = document.getElementById(id);
            if (!el || el.dataset.insightBound) return;
            el.dataset.insightBound = '1';
            el.addEventListener(event, handler);
        };
        const num = (id) => parseFloat(document.getElementById(id).value);
        bindOnce('petrol-price', 'input', () => { if (tracker) { tracker.saveFeatureSettings({ petrolPrice: num('petrol-price') }); tracker.renderPetrolComparison(); } });
        bindOnce('petrol-mileage', 'input', () => { if (tracker) { tracker.saveFeatureSettings({ petrolMileage: num('petrol-mileage') }); tracker.renderPetrolComparison(); } });
        bindOnce('ev-efficiency', 'input', () => { if (tracker) { tracker.saveFeatureSettings({ evEfficiency: num('ev-efficiency') }); tracker.renderPetrolComparison(); } });
        bindOnce('reminder-enabled', 'change', () => { if (tracker) { tracker.saveFeatureSettings({ reminderEnabled: document.getElementById('reminder-enabled').value === 'on' }); tracker.renderReminder(); } });
        bindOnce('reminder-days', 'input', () => { if (tracker) { tracker.saveFeatureSettings({ reminderDays: num('reminder-days') }); tracker.renderReminder(); } });
        bindOnce('reminder-battery-threshold', 'input', () => { if (tracker) { tracker.saveFeatureSettings({ batteryThreshold: num('reminder-battery-threshold') }); tracker.renderReminder(); } });
        bindOnce('reminder-current-battery', 'input', () => { if (tracker) { tracker.saveFeatureSettings({ currentBattery: document.getElementById('reminder-current-battery').value }); tracker.renderReminder(); } });
        bindOnce('setting-battery-kwh', 'input', () => { if (tracker) { tracker.saveFeatureSettings({ batteryKwh: num('setting-battery-kwh') }); tracker.updateSessionPreview(); } });
        bindOnce('setting-home-tariff', 'input', () => { if (tracker) { tracker.saveFeatureSettings({ homeTariff: num('setting-home-tariff') }); tracker.updateSessionPreview(); } });
        bindOnce('setting-outside-tariff', 'input', () => { if (tracker) { tracker.saveFeatureSettings({ outsideTariff: num('setting-outside-tariff') }); tracker.updateSessionPreview(); } });
        bindOnce('setting-charger-kw', 'input', () => { if (tracker) tracker.saveFeatureSettings({ chargerKw: num('setting-charger-kw') }); });
        bindOnce('setting-meter-reading', 'input', () => { if (tracker) tracker.saveFeatureSettings({ meterReading: document.getElementById('setting-meter-reading').value }); });
        bindOnce('reminder-notify-btn', 'click', async () => {
            if (!tracker) return;
            if (!('Notification' in window)) {
                tracker.showMessage('Browser notifications are not supported on this device/browser.', 'error');
                return;
            }
            try {
                const permission = await Notification.requestPermission();
                if (permission === 'granted') {
                    tracker.saveFeatureSettings({ lastNotifiedDate: '' });
                    tracker.showMessage('Browser notifications enabled for charging reminders.', 'success');
                } else {
                    tracker.showMessage('Notifications were not allowed. In-app reminders will still show here.', 'error');
                }
            } catch (error) {
                tracker.showMessage('Could not enable notifications. In-app reminders will still show here.', 'error');
            }
            tracker.renderReminder();
        });
    }

    renderInsights() {
        this.renderMonthlyChart();
        this.renderPetrolComparison();
        this.renderReminder();
    }

    renderMonthlyChart() {
        const chart = document.getElementById('monthly-chart');
        const empty = document.getElementById('monthly-chart-empty');
        if (!chart) return;
        if (!this.isAuthenticated() || this.chargingSessions.length === 0) {
            chart.innerHTML = '';
            if (empty) {
                empty.style.display = 'block';
                empty.textContent = this.isAuthenticated()
                    ? 'No charging sessions yet, so there is no monthly cost to chart. Add a session above and the chart will appear here.'
                    : 'Please log in to see your monthly charging cost chart.';
            }
            return;
        }
        const totals = {};
        this.chargingSessions.forEach(session => {
            const match = /^(\d{4})-(\d{2})/.exec(String(session.date || ''));
            if (!match) return;
            const key = `${match[1]}-${match[2]}`;
            totals[key] = (totals[key] || 0) + (Number(session.cost) || 0);
        });
        const months = [];
        const now = new Date();
        for (let i = 11; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            months.push({ key, label: d.toLocaleDateString('en-US', { month: 'short' }), year: d.getFullYear(), cost: totals[key] || 0 });
        }
        const max = Math.max(...months.map(m => m.cost), 0);
        if (empty) empty.style.display = max > 0 ? 'none' : 'block';
        chart.innerHTML = months.map(m => {
            const height = max > 0 ? Math.max(2, Math.round((m.cost / max) * 100)) : 2;
            const value = m.cost > 0 ? `₹${Math.round(m.cost).toLocaleString('en-IN')}` : '';
            return `<div class="chart-col" title="${m.label} ${m.year}: ₹${m.cost.toFixed(2)}">
                <div class="chart-value">${value}</div>
                <div class="chart-bar-wrap"><div class="chart-bar" style="height:${height}%"></div></div>
                <div class="chart-label">${m.label}<br>${String(m.year).slice(2)}</div>
            </div>`;
        }).join('');
    }

    renderPetrolComparison() {
        const setText = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
        if (!this.isAuthenticated()) {
            setText('petrol-distance', '0 km');
            setText('petrol-cost', '₹0.00');
            setText('petrol-ev-cost', '₹0.00');
            setText('petrol-savings', '₹0.00');
            setText('petrol-note', 'Please log in to see your petrol vs EV savings estimate.');
            return;
        }
        const settings = this.getFeatureSettings();
        const petrolPrice = Number(settings.petrolPrice) > 0 ? Number(settings.petrolPrice) : 0;
        const petrolMileage = Number(settings.petrolMileage) > 0 ? Number(settings.petrolMileage) : 0;
        const evEfficiency = Number(settings.evEfficiency) > 0 ? Number(settings.evEfficiency) : 0;
        const totalEnergy = this.chargingSessions.reduce((sum, s) => sum + (Number(s.energyAdded) || 0), 0);
        const evCost = this.chargingSessions.reduce((sum, s) => sum + (Number(s.cost) || 0), 0);
        const distance = totalEnergy * evEfficiency;
        const petrolLitres = petrolMileage > 0 ? distance / petrolMileage : 0;
        const petrolCost = petrolLitres * petrolPrice;
        const savings = petrolCost - evCost;
        setText('petrol-distance', `${Math.round(distance).toLocaleString('en-IN')} km`);
        setText('petrol-cost', `₹${petrolCost.toFixed(2)}`);
        setText('petrol-ev-cost', `₹${evCost.toFixed(2)}`);
        setText('petrol-savings', `${savings < 0 ? '-' : ''}₹${Math.abs(savings).toFixed(2)}`);
        if (totalEnergy <= 0) {
            setText('petrol-note', 'Add charging sessions with energy (kWh) to estimate how much you save versus petrol.');
        } else if (petrolPrice <= 0 || petrolMileage <= 0 || evEfficiency <= 0) {
            setText('petrol-note', 'Enter petrol price, petrol mileage and EV efficiency above zero to calculate the estimate.');
        } else {
            const evPerKm = distance > 0 ? evCost / distance : 0;
            const petrolPerKm = petrolMileage > 0 ? petrolPrice / petrolMileage : 0;
            setText('petrol-note', `Based on ${totalEnergy.toFixed(2)} kWh charged: about ₹${evPerKm.toFixed(2)}/km on EV vs ₹${petrolPerKm.toFixed(2)}/km on petrol (${petrolLitres.toFixed(1)} litres). Actual savings depend on your real distance and driving.`);
        }
    }

    renderReminder() {
        const banner = document.getElementById('reminder-banner');
        const status = document.getElementById('reminder-status');
        if (!banner || !status) return;
        if (!this.isAuthenticated()) {
            banner.style.display = 'none';
            status.textContent = 'Please log in to use charging reminders.';
            return;
        }
        const settings = this.getFeatureSettings();
        if (!settings.reminderEnabled) {
            banner.style.display = 'none';
            status.textContent = 'Charging reminder is off.';
            return;
        }
        const reminderDays = Number(settings.reminderDays) > 0 ? Number(settings.reminderDays) : 3;
        const threshold = Number(settings.batteryThreshold) >= 0 ? Number(settings.batteryThreshold) : 20;
        const reasons = [];
        let lastChargeText = 'No charging session recorded yet.';
        const dated = this.chargingSessions
            .map(s => ({ session: s, time: new Date(`${s.date}T00:00:00`).getTime() }))
            .filter(x => !isNaN(x.time))
            .sort((a, b) => b.time - a.time);
        if (dated.length > 0) {
            const today = new Date(); today.setHours(0, 0, 0, 0);
            const daysSince = Math.floor((today.getTime() - dated[0].time) / 86400000);
            lastChargeText = daysSince <= 0
                ? 'Last charge: today.'
                : `Last charge: ${daysSince} day${daysSince === 1 ? '' : 's'} ago (${this.formatDate(dated[0].session.date)}).`;
            if (daysSince >= reminderDays) {
                reasons.push(`It has been ${daysSince} days since your last charge (reminder set for ${reminderDays} days).`);
            }
        }
        const currentBattery = parseFloat(settings.currentBattery);
        if (!isNaN(currentBattery) && currentBattery <= threshold) {
            reasons.push(`Battery is at ${currentBattery}%, at or below your ${threshold}% threshold.`);
        }
        if (reasons.length > 0) {
            banner.style.display = 'block';
            banner.innerHTML = `<i class="fas fa-bell"></i> <strong>Time to charge?</strong> ${reasons.join(' ')}`;
            const todayKey = new Date().toISOString().split('T')[0];
            if ('Notification' in window && Notification.permission === 'granted' && settings.lastNotifiedDate !== todayKey) {
                try {
                    new Notification('EV Charging Reminder', { body: reasons.join(' ') });
                    this.saveFeatureSettings({ lastNotifiedDate: todayKey });
                } catch (error) { /* in-app banner already shown */ }
            }
        } else {
            banner.style.display = 'none';
        }
        const notifyState = ('Notification' in window) ? ` Browser notifications: ${Notification.permission}.` : ' Browser notifications are not supported here.';
        status.textContent = `${lastChargeText} Reminder after ${reminderDays} days without charging, or at/below ${threshold}% battery (if you enter current battery).${notifyState}`;
    }


    getStorageKey() {
        const username = (this.currentUser || 'guest');
        return `evChargingSessions:${username}`;
    }

    loadData() {
        try {
            const data = localStorage.getItem(this.storageKey);
            return data ? JSON.parse(data) : [];
        } catch (error) {
            console.error('Error loading data:', error);
            return [];
        }
    }

    saveData() {
        try {
            localStorage.setItem(this.storageKey, JSON.stringify(this.chargingSessions));
        } catch (error) {
            console.error('Error saving data:', error);
            this.showMessage('Error saving data. Please try again.', 'error');
        }
    }
}

// ----------------------------
// Authentication (client-side)
// ----------------------------
class AuthManager {
    constructor() {
        this.usersKey = 'evUsers';
        this.currentUserKey = 'evCurrentUser';
        // One-time migration: if no admin exists but users do, promote the earliest user to admin
        this.migrateEnsureAdmin();
    }

    get users() {
        try {
            return JSON.parse(localStorage.getItem(this.usersKey)) || {};
        } catch {
            return {};
        }
    }

    set users(val) {
        localStorage.setItem(this.usersKey, JSON.stringify(val));
    }

    getCurrentUser() {
        return localStorage.getItem(this.currentUserKey);
    }

    setCurrentUser(username) {
        if (username) localStorage.setItem(this.currentUserKey, username);
        else localStorage.removeItem(this.currentUserKey);
    }

    async hashPassword(password) {
        const enc = new TextEncoder();
        const data = enc.encode(password);
        const hashBuffer = await crypto.subtle.digest('SHA-256', data);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
        return hashHex;
    }

    async register(username, email, password) {
        username = (username || '').trim();
        email = (email || '').trim();
        if (!username || !email || !password) throw new Error('All fields are required');
        const users = this.users;
        if (users[username]) throw new Error('Username is already taken');
        const passwordHash = await this.hashPassword(password);
        const isFirstUser = Object.keys(users).length === 0;
        users[username] = { email, passwordHash, createdAt: new Date().toISOString(), role: isFirstUser ? 'admin' : 'user' };
        this.users = users;
        this.setCurrentUser(username);
        return username;
    }

    async login(username, password) {
        username = (username || '').trim();
        if (!username || !password) throw new Error('Username and password are required');
        const users = this.users;
        const user = users[username];
        if (!user) throw new Error('Invalid username or password');
        const passwordHash = await this.hashPassword(password);
        if (user.passwordHash !== passwordHash) throw new Error('Invalid username or password');
        this.setCurrentUser(username);
        return username;
    }

    logout() {
        this.setCurrentUser(null);
    }

    listUsers() {
        const users = this.users;
        return Object.entries(users).map(([username, info]) => ({
            username,
            email: info.email || '',
            createdAt: info.createdAt || '',
            role: info.role || 'user'
        }));
    }

    isAdmin(username) {
        if (!username) return false;
        const users = this.users;
        return (users[username]?.role === 'admin');
    }

    countAdmins() {
        const users = this.users;
        return Object.values(users).filter(u => (u.role === 'admin')).length;
    }

    deleteUser(targetUsername, actingUsername) {
        const users = this.users;
        if (!users[targetUsername]) return false;
        // Only admins can delete users
        if (!this.isAdmin(actingUsername)) return false;
        // Prevent deleting the last remaining admin
        const targetIsAdmin = (users[targetUsername]?.role === 'admin');
        if (targetIsAdmin && this.countAdmins() <= 1) {
            throw new Error('Cannot delete the last remaining admin. Create another admin first.');
        }
        // Remove user record
        delete users[targetUsername];
        this.users = users;
        // Remove their stored sessions
        try {
            localStorage.removeItem(`evChargingSessions:${targetUsername}`);
        } catch {}
        // If deleting current user, log out
        if (this.getCurrentUser() === targetUsername) {
            this.logout();
        }
        return true;
    }

    setRole(targetUsername, newRole, actingUsername) {
        const users = this.users;
        if (!users[targetUsername]) throw new Error('User not found');
        if (!this.isAdmin(actingUsername)) throw new Error('Only admins can change roles');
        if (!['admin','user'].includes(newRole)) throw new Error('Invalid role');
        const targetIsAdmin = (users[targetUsername].role === 'admin');
        if (targetIsAdmin && newRole === 'user' && this.countAdmins() <= 1) {
            throw new Error('Cannot demote the last remaining admin. Promote another user first.');
        }
        users[targetUsername].role = newRole;
        this.users = users;
        return true;
    }

    promoteUser(targetUsername, actingUsername) {
        return this.setRole(targetUsername, 'admin', actingUsername);
    }

    demoteUser(targetUsername, actingUsername) {
        return this.setRole(targetUsername, 'user', actingUsername);
    }

    migrateEnsureAdmin() {
        let users;
        try {
            users = this.users;
        } catch {
            users = {};
        }
        const names = Object.keys(users);
        if (names.length === 0) return; // nothing to do
        const hasAdmin = names.some(n => users[n]?.role === 'admin');
        if (hasAdmin) return;
        // Pick earliest createdAt, otherwise first alphabetical
        let pick = names[0];
        try {
            const sorted = names.slice().sort((a, b) => {
                const ca = users[a]?.createdAt ? Date.parse(users[a].createdAt) : Infinity;
                const cb = users[b]?.createdAt ? Date.parse(users[b].createdAt) : Infinity;
                if (ca === cb) return a.localeCompare(b);
                return ca - cb;
            });
            pick = sorted[0];
        } catch {}
        users[pick] = { ...users[pick], role: 'admin' };
        this.users = users;
    }
}

function setupAuthUI(auth, onUserChange) {
    const loginBtn = document.getElementById('login-btn');
    const registerBtn = document.getElementById('register-btn');
    const logoutBtn = document.getElementById('logout-btn');
    const manageBtn = document.getElementById('manage-btn');
    const authStatus = document.getElementById('auth-status');
    const modal = document.getElementById('auth-modal');
    const modalClose = document.getElementById('auth-close');
    const tabLogin = document.getElementById('tab-login');
    const tabRegister = document.getElementById('tab-register');
    const tabManage = document.getElementById('tab-manage');
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');
    const managePanel = document.getElementById('manage-accounts');
    const usersList = document.getElementById('users-list');
    const usersExportBtn = document.getElementById('users-export-btn');
    const usersImportBtn = document.getElementById('users-import-btn');
    const usersImportFile = document.getElementById('users-import-file');

    function updateHeader() {
        const user = auth.getCurrentUser();
        if (user) {
            authStatus.textContent = `Logged in as ${user}`;
            loginBtn.style.display = 'none';
            registerBtn.style.display = 'none';
            logoutBtn.style.display = 'inline-flex';
        } else {
            authStatus.textContent = 'Not logged in';
            loginBtn.style.display = 'inline-flex';
            registerBtn.style.display = 'inline-flex';
            logoutBtn.style.display = 'none';
        }
        // Toggle Manage tab visibility for admins only
        if (tabManage) {
            const isAdmin = auth.isAdmin(user);
            tabManage.style.display = isAdmin ? 'inline-block' : 'none';
        }
        if (manageBtn) {
            const isAdmin = auth.isAdmin(user);
            manageBtn.style.display = (user && isAdmin) ? 'inline-flex' : 'none';
        }
    }

    function openModal(showRegister = false, showManage = false) {
        modal.classList.add('show');
        modal.setAttribute('aria-hidden', 'false');
        if (showManage) {
            setActiveTab('manage');
        } else if (showRegister) {
            tabLogin.classList.remove('active');
            tabRegister.classList.add('active');
            loginForm.style.display = 'none';
            registerForm.style.display = 'block';
            managePanel.style.display = 'none';
        } else {
            tabLogin.classList.add('active');
            tabRegister.classList.remove('active');
            loginForm.style.display = 'block';
            registerForm.style.display = 'none';
            managePanel.style.display = 'none';
        }
    }

    function closeModal() {
        modal.classList.remove('show');
        modal.setAttribute('aria-hidden', 'true');
    }

    loginBtn.addEventListener('click', () => openModal(false));
    registerBtn.addEventListener('click', () => openModal(true));
    if (manageBtn) manageBtn.addEventListener('click', () => openModal(false, true));
    modalClose.addEventListener('click', () => closeModal());
    modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal();
    });
    function setActiveTab(which) {
        // Reset
        [tabLogin, tabRegister, tabManage].forEach(t => t && t.classList.remove('active'));
        loginForm.style.display = 'none';
        registerForm.style.display = 'none';
        if (managePanel) managePanel.style.display = 'none';
        // Activate
        if (which === 'login') {
            tabLogin.classList.add('active');
            loginForm.style.display = 'block';
        } else if (which === 'register') {
            tabRegister.classList.add('active');
            registerForm.style.display = 'block';
        } else if (which === 'manage') {
            const user = auth.getCurrentUser();
            if (!auth.isAdmin(user)) {
                tracker?.showMessage?.('Only admins can manage users.', 'error');
                tabLogin.classList.add('active');
                loginForm.style.display = 'block';
                return;
            }
            tabManage.classList.add('active');
            if (managePanel) {
                managePanel.style.display = 'block';
                renderUsers();
            }
        }
    }

    tabLogin.addEventListener('click', () => setActiveTab('login'));
    tabRegister.addEventListener('click', () => setActiveTab('register'));
    if (tabManage) tabManage.addEventListener('click', () => setActiveTab('manage'));

    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('login-username').value;
        const password = document.getElementById('login-password').value;
        try {
            const user = await auth.login(username, password);
            updateHeader();
            closeModal();
            onUserChange(user);
        } catch (err) {
            tracker?.showMessage?.(err.message || 'Login failed', 'error');
        }
    });

    registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('reg-username').value;
        const email = document.getElementById('reg-email').value;
        const password = document.getElementById('reg-password').value;
        const confirm = document.getElementById('reg-confirm').value;
        if (password !== confirm) {
            tracker?.showMessage?.('Passwords do not match', 'error');
            return;
        }
        try {
            const user = await auth.register(username, email, password);
            updateHeader();
            closeModal();
            onUserChange(user);
            tracker?.showMessage?.('Account created and logged in!', 'success');
        } catch (err) {
            tracker?.showMessage?.(err.message || 'Registration failed', 'error');
        }
    });

    logoutBtn.addEventListener('click', () => {
        auth.logout();
        updateHeader();
        onUserChange(null);
    });

    // Initial header setup
    updateHeader();

    function renderUsers() {
        if (!usersList) return;
        const users = auth.listUsers();
        const current = auth.getCurrentUser();
        if (users.length === 0) {
            usersList.innerHTML = '<div style="color:#718096;">No users found.</div>';
            return;
        }
        const isAdmin = auth.isAdmin(current);
        usersList.innerHTML = users.map(u => {
            const meta = u.createdAt ? ` <span style="color:#718096; font-size:12px;">(joined ${new Date(u.createdAt).toLocaleDateString()})</span>` : '';
            const isCurrent = u.username === current;
            const roleBadge = u.role === 'admin' ? `<span style=\"background:#805ad5; color:#fff; padding:2px 6px; border-radius:999px; font-size:11px; margin-left:6px;\">admin</span>` : '';
            const canPromote = isAdmin && u.role !== 'admin';
            const canDemote = isAdmin && u.role === 'admin' && !(u.username === current && auth.countAdmins() <= 1);
            return `
                <div style="display:flex; align-items:center; justify-content:space-between; padding:6px 8px; border-bottom:1px solid #edf2f7;">
                    <div>
                        <strong>${u.username}</strong>${roleBadge}${meta}
                        ${u.email ? `<div style=\"color:#718096; font-size:12px;\">${u.email}</div>` : ''}
                        ${isCurrent ? `<div style=\"color:#805ad5; font-size:12px;\">Currently logged in</div>` : ''}
                    </div>
                    <div>
                        ${canPromote ? `<button class=\"btn-secondary\" data-promote=\"${u.username}\" style=\"padding:6px 10px; font-size:12px; margin-right:6px;\">\n                            <i class=\"fas fa-user-shield\"></i> Make Admin\n                        </button>` : ''}
                        ${canDemote ? `<button class=\"btn-secondary\" data-demote=\"${u.username}\" style=\"padding:6px 10px; font-size:12px; margin-right:6px;\">\n                            <i class=\"fas fa-user\"></i> Demote\n                        </button>` : ''}
                        ${isAdmin ? `<button class=\"btn-danger\" data-username=\"${u.username}\" style=\"padding:6px 10px; font-size:12px;\">\n                            <i class=\"fas fa-user-slash\"></i> Delete\n                        </button>` : ''}
                    </div>
                </div>
            `;
        }).join('');
        // Bind delete buttons
        usersList.querySelectorAll('button[data-username]').forEach(btn => {
            btn.addEventListener('click', () => {
                const uname = btn.getAttribute('data-username');
                const warn = `Delete user \"${uname}\"? This will remove their account and all their charging sessions on this device.`;
                if (confirm(warn)) {
                    try {
                        const deleted = auth.deleteUser(uname, auth.getCurrentUser());
                        if (deleted) {
                            const cur = auth.getCurrentUser();
                            if (!cur || cur === 'null') {
                                onUserChange(null);
                                closeModal();
                                tracker?.showMessage?.(`User ${uname} deleted.`, 'success');
                            } else {
                                renderUsers();
                                tracker?.showMessage?.(`User ${uname} deleted.`, 'success');
                            }
                            updateHeader();
                        }
                    } catch (e) {
                        tracker?.showMessage?.(e.message || 'Unable to delete user', 'error');
                    }
                }
            });
        });
    }

    return { updateHeader };
}

// Initialize the tracker when the page loads
let tracker;
let auth;
document.addEventListener('DOMContentLoaded', () => {
    auth = new AuthManager();

    function initTrackerForUser(user) {
        // Preserve old reference for message display during switch
        const prev = tracker;
        tracker = new EVChargingTracker(user);
        // If switching users, make sure UI reflects new data
        tracker.updateDisplay();
        if (prev && user) {
            tracker.showMessage(`Switched to ${user}`, 'success');
        }
    }

    const { updateHeader } = setupAuthUI(auth, (user) => {
        initTrackerForUser(user || null);
    });

    // Start app with current user (if any)
    initTrackerForUser(auth.getCurrentUser());
    updateHeader();
});

// Add some sample data for demonstration (you can remove this)
document.addEventListener('DOMContentLoaded', () => {
    // Check if there's no existing data and add sample data
    setTimeout(() => {
        if (tracker && tracker.currentUser && tracker.chargingSessions.length === 0) {
            const sampleData = [
                {
                    id: Date.now() - 86400000,
                    date: new Date(Date.now() - 86400000).toISOString().split('T')[0],
                    startTime: '22:00',
                    endTime: '01:00',
                    location: 'Home Garage',
                    chargerType: '7.2 kW',
                    startBattery: 25,
                    endBattery: 80,
                    meterStart: 1250.00,
                    meterEnd: 1291.30,
                    tariff: 8.0,
                    energyAdded: 41.3,
                    cost: 330.40,
                    duration: 180,
                    notes: 'Overnight charging at home'
                },
                {
                    id: Date.now() - 172800000,
                    date: new Date(Date.now() - 172800000).toISOString().split('T')[0],
                    startTime: '10:15',
                    endTime: '11:00',
                    location: 'Public Fast Charger - Downtown',
                    chargerType: '60 kW',
                    startBattery: 15,
                    endBattery: 85,
                    meterStart: 2000.00,
                    meterEnd: 2052.50,
                    tariff: 12.0,
                    energyAdded: 52.5,
                    cost: 630.00,
                    duration: 45,
                    notes: 'Quick charge during shopping trip'
                }
            ];
            
            // Add sample data with a small delay to show the animation
            sampleData.forEach((session, index) => {
                setTimeout(() => {
                    if (!tracker) return;
                    tracker.chargingSessions.push(session);
                    tracker.saveData();
                    tracker.updateDisplay();
                }, index * 500);
            });
        }
    }, 1000);
});

// Add keyboard shortcuts
document.addEventListener('keydown', (e) => {
    // Ctrl/Cmd + S to save (submit form)
    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        const form = document.getElementById('charging-form');
        if (form.checkValidity()) {
            tracker.addChargingSession();
        } else {
            form.reportValidity();
        }
    }
    
    // Ctrl/Cmd + E to export
    if ((e.ctrlKey || e.metaKey) && e.key === 'e') {
        e.preventDefault();
        tracker.exportData();
    }
});

// Add service worker for offline functionality (optional)
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js')
            .then(registration => {
                console.log('SW registered: ', registration);
            })
            .catch(registrationError => {
                console.log('SW registration failed: ', registrationError);
            });
    });
}
