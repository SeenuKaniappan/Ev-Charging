### Import Format
- Supported: CSV (`.csv`) and Excel (`.xlsx`/`.xls`) via SheetJS (CDN)
- Recommended columns (case-insensitive; similar to exported headers):
  - Date, Start Time, End Time, Location, Charger Type, Start Battery %, End Battery %, Initial Meter (kWh), End Meter (kWh), Tariff (₹/kWh), Energy Added (kWh), Cost (₹), Duration (min), Duration (hours), Avg kW, Notes
- Notes:
  - If Energy/Cost/Duration are missing, the app will compute them when possible (e.g., from meter readings, tariff, or start/end time)
  - Imported sessions are added to the top of your current user’s history
  - Data is per-user. Ensure you are logged in to the intended user before importing

# EV Charging Tracker
### Local Development (Recommended)
Some features like password hashing rely on the Web Crypto API (`crypto.subtle`), which requires a secure context (HTTPS or localhost). To ensure everything works:

Option A: Using Node (recommended)
- Prerequisites: Node.js installed
- Steps:
  1. Install dependencies (none required)
  2. Start the local server:
     - `npm start`
     - Or `node server.js`
  3. Open http://localhost:8080 in your browser

Option B: Any static server
- Use VS Code Live Server or `python -m http.server` from this folder
- Open the served URL in your browser

### User Accounts and Data Isolation
- Accounts are stored in `localStorage` under `evUsers` with hashed passwords (SHA-256)
- Current user is stored under `evCurrentUser`
- Charging sessions are stored per-user under `evChargingSessions:<username>` (guest uses `evChargingSessions:guest`)
- To reset, clear these keys in DevTools > Application > Local Storage


A modern, responsive web application for tracking your electric vehicle charging sessions. Keep detailed records of your charging history, monitor costs, and analyze your charging patterns.

## Features

### 📊 Comprehensive Tracking
- **Date & Time**: Record when each charging session occurred
- **Location**: Track where you charged (home, public stations, etc.)
- **Charger Type**: Support for Level 1, Level 2, DC Fast Charging, and Tesla Supercharger
- **Battery Levels**: Track start and end battery percentages
- **Energy Added**: Automatic calculation or manual entry of kWh added
- **Cost Tracking**: Monitor how much each session costs
- **Duration**: Record charging time in minutes
- **Notes**: Add additional details about each session

### 📈 Statistics Dashboard
- Total number of charging sessions
- Total energy consumed (kWh)
- Total cost spent on charging
- Average charging duration

### 📊 Monthly Cost Chart, Petrol Savings & Reminder
- **Monthly Charging Cost chart**: Bar chart of charging cost per month for the last 12 months, calculated from your saved sessions
- **Petrol vs EV Savings**: Estimates distance from total kWh charged × EV efficiency (km/kWh, editable), then compares your EV charging cost with the petrol cost for the same distance using editable petrol price (₹/litre) and petrol mileage (km/litre). Defaults: ₹102/litre, 15 km/litre, 6 km/kWh
- **Charging Reminder**: In-app reminder when it has been a set number of days since your last charge, or when an entered current battery % is at/below your threshold. Optional browser notifications (checked when the app is opened, as this is a static PWA with no server)
- Feature settings are saved per user in `localStorage` under `evFeatureSettings:<username>`

### 💾 Data Management
- **Local Storage**: All data is stored locally in your browser
- **Export Function**: Download your data as CSV for external analysis
- **Data Persistence**: Your data is automatically saved and restored
- **Clear Data**: Option to reset all data when needed

### 🎨 Modern UI/UX
- Responsive design that works on desktop, tablet, and mobile
- Beautiful gradient design with smooth animations
- Intuitive form with smart defaults
- Real-time statistics updates
- Hover effects and visual feedback

### 📦 PWA (Installable App)
- Install to home screen from Chrome/Edge (Desktop/Mobile): open the site and choose "Install" or "Add to Home Screen"
- Works offline via Service Worker cache
- Standalone, full-screen experience

## Getting Started

### Quick Start (Windows)
1. Double-click `start-8081.cmd` in the project folder
2. Your browser will open at http://localhost:8081
3. Always use this URL so your local data (users/sessions) stays consistent

### Installation
1. Download or clone this repository
2. For full functionality (including login/registration hashing), run a local server (see Local Development below)
3. Or open `index.html` directly in your web browser for basic usage
4. Start tracking your EV charging sessions!

### Usage
1. **Add a Charging Session**: Fill out the form with your charging details and click "Save Charging Session"
2. **View Statistics**: Check the statistics cards to see your charging summary
3. **Review History**: Scroll down to see all your previous charging sessions in a table
4. **Export Data**: Click "Export Data" to download your charging history as a CSV file
5. **Delete Sessions**: Use the trash icon in the history table to remove individual sessions
6. **Import Data**: Click "Template CSV" to download a sample, fill in rows, then click "Import Data" and pick your CSV/Excel file

### Keyboard Shortcuts
- `Ctrl/Cmd + S`: Save the current form (submit)
- `Ctrl/Cmd + E`: Export data to CSV

## Technical Details

### Technologies Used
- **HTML5**: Semantic markup and modern form elements
- **CSS3**: Grid layout, flexbox, animations, and responsive design
- **Vanilla JavaScript**: ES6+ features, local storage, and modern APIs
- **Font Awesome**: Icons for better visual appeal

### Browser Compatibility
- Chrome 60+
- Firefox 55+
- Safari 12+
- Edge 79+

### Data Storage
All data is stored locally in your browser using `localStorage`. This means:
- ✅ Your data never leaves your device
- ✅ No internet connection required after initial load
- ✅ Complete privacy and security
- ⚠️ Data is tied to your browser and device
- ⚠️ Clearing browser data will remove your charging history

## Features in Detail

### Smart Energy Calculation
The app automatically calculates energy added based on battery percentage change, assuming a 75 kWh battery capacity (you can modify this in the code). You can also manually enter the exact kWh value if you know it.

### Responsive Design
The interface adapts to different screen sizes:
- **Desktop**: Full grid layout with all features visible
- **Tablet**: Optimized grid with touch-friendly controls
- **Mobile**: Single-column layout with stacked elements

### Data Export
Export your data in CSV format for use in spreadsheet applications like Excel or Google Sheets. The export includes all fields with proper formatting.

## Customization

### Modifying Battery Capacity
To change the assumed battery capacity for automatic energy calculation, edit line 67 in `script.js`:
```javascript
const batteryCapacity = 75; // Change this value to your EV's battery capacity in kWh
```

### Adding New Charger Types
To add new charger types, modify the select options in `index.html` around line 45.

### Styling Changes
All visual styling is contained in `styles.css`. You can modify colors, fonts, and layout by editing this file.

## Sample Data
The app includes sample charging sessions to demonstrate functionality. These will only appear if you have no existing data and will be automatically added after a short delay.

## Future Enhancements
Potential features that could be added:
- Yearly summaries
- Cost per kWh calculations
- Integration with charging network APIs
- Photo attachments for charging sessions
- Backup and sync functionality

## Support
This is a client-side web application that runs entirely in your browser. If you encounter any issues:
1. Make sure you're using a modern browser
2. Check that JavaScript is enabled
3. Clear your browser cache and reload the page
4. Check the browser console for any error messages

## License
This project is open source and available under the MIT License.

---

**Happy Charging! ⚡🚗**
