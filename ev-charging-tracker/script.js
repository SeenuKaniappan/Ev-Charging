// EV Charging Tracker JavaScript

class EVChargingTracker {
    constructor() {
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

        // Auto-calc energy and cost from meter readings
        ['meter-start','meter-end','tariff'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.addEventListener('input', () => this.calculateFromMeter());
        });

        // Auto-calc duration from start/end time
        ['start-time','end-time'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.addEventListener('change', () => this.calculateDuration());
        });
    }

    setDefaultDate() {
        const today = new Date();
        const dateString = today.toISOString().split('T')[0];
        const startTime = today.toTimeString().split(' ')[0].substring(0, 5);
        const endDate = new Date(today.getTime() + 60 * 60000); // +60 minutes
        const endTime = endDate.toTimeString().split(' ')[0].substring(0, 5);

        document.getElementById('date').value = dateString;
        const st = document.getElementById('start-time');
        const et = document.getElementById('end-time');
        if (st) st.value = startTime;
        if (et) et.value = endTime;
        this.calculateDuration();
    }

    calculateEnergyAddedFromBattery() {
        const startBattery = parseFloat(document.getElementById('start-battery').value) || 0;
        const endBattery = parseFloat(document.getElementById('end-battery').value) || 0;
        if (endBattery > startBattery) {
            const batteryCapacity = 75; // kWh, can be customized
            const energyAdded = ((endBattery - startBattery) / 100) * batteryCapacity;
            const energyEl = document.getElementById('energy-added');
            if (energyEl && !energyEl.readOnly) {
                energyEl.value = energyAdded.toFixed(2);
            } else if (energyEl) {
                // If readonly (meter-based), only fill if meters are empty
                const ms = parseFloat(document.getElementById('meter-start').value);
                const me = parseFloat(document.getElementById('meter-end').value);
                if (!ms && !me) energyEl.value = energyAdded.toFixed(2);
            }
        }
    }

    calculateFromMeter() {
        const ms = parseFloat(document.getElementById('meter-start').value);
        const me = parseFloat(document.getElementById('meter-end').value);
        const tariff = parseFloat(document.getElementById('tariff').value) || 0;
        const energyEl = document.getElementById('energy-added');
        const costEl = document.getElementById('cost');
        if (!isNaN(ms) && !isNaN(me) && me >= ms) {
            const energy = +(me - ms).toFixed(2);
            energyEl.value = energy.toString();
            const cost = +(energy * tariff).toFixed(2);
            costEl.value = cost.toString();
        } else {
            // Clear if invalid
            energyEl.value = '';
            costEl.value = '';
        }
    }

    calculateDuration() {
        const st = document.getElementById('start-time').value;
        const et = document.getElementById('end-time').value;
        const durationEl = document.getElementById('duration');
        if (!st || !et) return;
        // Build Date objects using the selected date to handle day wrap if needed
        const date = document.getElementById('date').value || new Date().toISOString().split('T')[0];
        const minutes = this.getDurationMinutes(date, st, et);
        if (minutes >= 0 && durationEl) durationEl.value = minutes;
    }

    getDurationMinutes(date, startTime, endTime) {
        const start = new Date(`${date}T${startTime}:00`);
        let end = new Date(`${date}T${endTime}:00`);
        if (end < start) end = new Date(end.getTime() + 24 * 60 * 60000);
        const diffMs = end - start;
        return Math.round(diffMs / 60000);
    }

    addChargingSession() {
        const formData = new FormData(document.getElementById('charging-form'));
        const date = formData.get('date');
        const startTime = formData.get('start-time');
        const endTime = formData.get('end-time');
        const computedDuration = (startTime && endTime) ? this.getDurationMinutes(date, startTime, endTime) : (parseInt(formData.get('duration')) || 0);
        const session = {
            id: Date.now(),
            date: date,
            startTime: startTime,
            endTime: endTime,
            location: formData.get('location'),
            chargerType: formData.get('charger-type'),
            startBattery: parseFloat(formData.get('start-battery')),
            endBattery: parseFloat(formData.get('end-battery')),
            meterStart: parseFloat(formData.get('meter-start')),
            meterEnd: parseFloat(formData.get('meter-end')),
            tariff: parseFloat(formData.get('tariff')) || 0,
            energyAdded: parseFloat(formData.get('energy-added')) || 0,
            cost: parseFloat(formData.get('cost')) || 0,
            duration: computedDuration,
            durationHours: +(computedDuration / 60).toFixed(2),
            notes: formData.get('notes') || ''
        };

        // Validation
        if (!isNaN(session.startBattery) && !isNaN(session.endBattery) && session.endBattery <= session.startBattery) {
            this.showMessage('End battery percentage must be higher than start battery percentage!', 'error');
            return;
        }
        if (!isNaN(session.meterStart) && !isNaN(session.meterEnd) && session.meterEnd < session.meterStart) {
            this.showMessage('End meter reading must be greater than or equal to initial meter reading!', 'error');
            return;
        }

        this.chargingSessions.unshift(session);
        this.saveData();
        this.updateDisplay();
        this.resetForm();
        this.showMessage('Charging session added successfully!', 'success');
    }

    deleteSession(id) {
        if (confirm('Are you sure you want to delete this charging session?')) {
            this.chargingSessions = this.chargingSessions.filter(session => session.id !== id);
            this.saveData();
            this.updateDisplay();
            this.showMessage('Charging session deleted successfully!', 'success');
        }
    }

    updateDisplay() {
        this.updateStatistics();
        this.updateHistory();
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
                <td>${session.endTime || ''}</td>
                <td>${session.location}</td>
                <td>${session.chargerType}</td>
                <td>${session.startBattery}% → ${session.endBattery}%</td>
                <td>${deltaB}%</td>
                <td>${(session.energyAdded || 0).toFixed(2)} kWh</td>
                <td>₹${(session.cost || 0).toFixed(2)}</td>
                <td>${session.duration} min</td>
                <td>${hours.toFixed(2)} h</td>
                <td>${avgKw.toFixed(2)}</td>
                <td>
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

    loadData() {
        try {
            const data = localStorage.getItem('evChargingSessions');
            return data ? JSON.parse(data) : [];
        } catch (error) {
            console.error('Error loading data:', error);
            return [];
        }
    }

    saveData() {
        try {
            localStorage.setItem('evChargingSessions', JSON.stringify(this.chargingSessions));
        } catch (error) {
            console.error('Error saving data:', error);
            this.showMessage('Error saving data. Please try again.', 'error');
        }
    }
}

// Initialize the tracker when the page loads
let tracker;
document.addEventListener('DOMContentLoaded', () => {
    tracker = new EVChargingTracker();
});

// Add some sample data for demonstration (you can remove this)
document.addEventListener('DOMContentLoaded', () => {
    // Check if there's no existing data and add sample data
    setTimeout(() => {
        if (tracker.chargingSessions.length === 0) {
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
