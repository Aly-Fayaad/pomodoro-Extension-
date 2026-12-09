# Pomodoro Timer Extension

A simple Chrome extension that helps you stay focused using the Pomodoro technique. It includes a customizable Pomodoro timer along with fixed short and long breaks.

## Features

- **Pomodoro timer** with a user-configurable length (1–180 minutes, default 25)
- **Short break** fixed at 5 minutes
- **Long break** fixed at 15 minutes
- Start / Pause and Reset controls
- Timer state is saved with `chrome.storage.local`, so it survives closing and reopening the popup
- Completion beep and "Time's up!" message
- Live countdown shown in the popup tab title
- Spacebar to start/pause (when no input or button is focused)


## Usage

1. Click the extension icon to open the timer.
2. Choose a mode:
   - **Pomodoro** — focus session using your custom length.
   - **Short Break** — 5-minute break.
   - **Long Break** — 15-minute break.
3. Enter your desired Pomodoro length in the input field (applies when not running).
4. Press **Start** to begin the countdown, and **Pause** to stop it temporarily.
5. Press **Reset** to restore the full duration for the current mode.

## Project Structure

```
pomodoro extention/
├── manifest.json        # Extension configuration (Manifest V3)
├── service-worker.js    # Background service worker
├── image.png            # Extension image
└── popup/
    ├── popup.html       # Popup markup
    ├── popup.css        # Popup styles
    └── popup.js         # Timer logic and state persistence
```

## Permissions

- `storage` — saves the timer state and custom Pomodoro length locally.

## Development

After making changes:

1. Go to `chrome://extensions`.
2. Click the reload icon on the Pomodoro Timer card.
3. Reopen the popup to see the changes.
