# EV Charging Tracker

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

## Getting Started

### Installation
1. Download or clone this repository
2. Open `index.html` in your web browser
3. Start tracking your EV charging sessions!

### Usage
1. **Add a Charging Session**: Fill out the form with your charging details and click "Save Charging Session"
2. **View Statistics**: Check the statistics cards to see your charging summary
3. **Review History**: Scroll down to see all your previous charging sessions in a table
4. **Export Data**: Click "Export Data" to download your charging history as a CSV file
5. **Delete Sessions**: Use the trash icon in the history table to remove individual sessions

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
- Charts and graphs for data visualization
- Monthly/yearly summaries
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
