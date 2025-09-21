# App Icons for PWA

Provide at least these PNG files for best installability on Android/Desktop:

- icon-192.png (192x192)
- icon-512.png (512x512)
- maskable-192.png (192x192, maskable safe zone)
- maskable-512.png (512x512, maskable safe zone)

Tips to generate quickly:
- Use https://maskable.app/editor to create maskable icons
- Or export from your logo in an image editor (transparent PNG preferred)

Place the files in this `icons/` folder so they are available at:
- /icons/icon-192.png
- /icons/icon-512.png
- /icons/maskable-192.png
- /icons/maskable-512.png

After adding the icons:
- Reload the site at http://localhost:8080
- Check DevTools > Application > Manifest to verify all icons are detected
- You should see the install prompt (or use the browser menu: Install/Add to Home Screen)
