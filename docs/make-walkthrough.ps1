# Rebuild the screenshots and FoodShare-App-Walkthrough.pdf.
# Before running: npm run db:local (terminal 1), npm run seed, npm run dev (terminal 2).
# Needs: Google Chrome, Python with pillow + reportlab, and playwright-core (path is set at the top of capture.js).
# Arrow notes (Hinglish text + where each arrow points) are in notes.py.

$docs = $PSScriptRoot
$shots = Join-Path $docs 'screenshots'
$annotated = Join-Path $shots 'annotated'

node (Join-Path $docs 'capture.js') $shots
if ($?) { python -I (Join-Path $docs 'build.py') $shots $annotated (Join-Path $docs 'FoodShare-App-Walkthrough.pdf') }
