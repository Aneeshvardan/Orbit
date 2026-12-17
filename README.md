# Orbit 1.5 Preview

Orbit is a voice-first personal assistant for Apple Silicon Macs. It runs in the menu bar, manages tasks and notes, and can use Apple’s on-device language model for conversation and editing. The installed app is `~/Applications/Orbit Preview.app`. Source and tests are in `~/Orbit`.

**New in 1.5** — Choose a name, accent color, spoken replies and input mode on first launch or in Assistant settings → Profile. Text input is the default. Hands-free listening and login startup are opt-in. The preview installs separately from 1.4.

[Packaging and distribution](DISTRIBUTION.md) covers the Mac ZIP and Orbit Pocket, an offline-capable mobile web app for tasks and notes with manual JSON transfer. Both are development previews. Live device testing for 1.5 is pending.

**Previous release.** Orbit 1.4 passed the automated checks. The owner confirmed that all desktop checks passed on his Mac, including Apple Intelligence conversation and speech rewriting.

[Setup and voice commands](Start%20Here.md) · [Earlier Chrome version](Chrome%20version.md) · [Native source](Native/)

## How we got here

1. **Local prototype.** We explored a sample Electron notes exporter with REA, then built Orbit separately as a local checklist with reminders, browser notifications, timers, and speech.
2. **Voice conversations.** We added wake phrases, spoken yes/no confirmations, missing-time questions, corrections, spoken briefings, a notebook, and a speech editor.
3. **Standalone Mac app.** We packaged the interface in a Swift menu-bar app with its own window, local speech, Apple Intelligence integration, a Reminders helper, and login controls. Chrome and the Python web server are optional legacy components.
4. **Reliability and controls.** We routed file requests to a native picker, filtered repetitive introductions, added model cancellation and timeouts, and expanded Mac controls. Version 1.2 added microphone recovery, adjustable conversation timing and Shortcuts. Version 1.3 added break mode and interruptions.
5. **Personalization in 1.4.** We added meeting detection, experimental voice matching, explicit memory, on-demand screen text, morning briefings, proactive reminders, personality controls, and follow-up commands.

## Current capabilities

| Area | What Orbit does |
|---|---|
| Voice | Responds to “Orbit”, accepts a follow-up for 25 seconds by default, and can ask “Anything else?” after actions. You can adjust the time window and pause between words. |
| Privacy and interruptions | “Take a break, Orbit” returns to wake-only mode. “Orbit, stop” interrupts the answer and gives you the floor. Pause listening switches the mic off. Meeting mode pauses speech and recognition automatically or manually. |
| Tasks | Add, edit, complete, delete, star and snooze tasks. Run countdowns, review priorities and optionally send timed tasks to Apple Reminders. Sync is one-way. |
| Mac actions | Open a selected file, launch or switch apps, open common folders, list running apps, check battery, adjust volume and control Music or Spotify. Named Apple Shortcuts and online searches require confirmation. |
| Notes and writing | Dictate notes, autosave drafts, replace wording, estimate speaking time, preview revisions and save them separately. A rules-based cleanup is available when AI is unavailable. |
| Personal context | Save and forget preferences or projects explicitly. Adjust tone, humor and answer length. Ask for a shorter answer, a new explanation or continuation after an interruption. |
| Daily routine | Combine starred tasks and Apple Calendar. Schedule a daily briefing and enable 90-minute check-ins for unfinished work between 9 AM and 6 PM. |
| Screen | On confirmation, capture the display under the pointer once, exclude Orbit’s windows, recognize text, read it aloud or request a local explanation. Captured text clears after two minutes, on break or meeting entry, or manually. |

## Tech stack and source map

| Layer | Technology | Main files |
|---|---|---|
| Desktop shell | Swift, Cocoa/AppKit, WebKit WKWebView, ServiceManagement | [Orbit.swift](Native/Orbit.swift), [Info.plist](Native/Info.plist) |
| Interface | HTML, CSS, vanilla JavaScript, Canvas | [index.html](index.html), [features.html](Native/features.html), [features.css](Native/features.css) |
| Conversation and tasks | JavaScript command parsing, confirmation state, timers, task storage | [assistant.js](assistant.js), [desk.js](desk.js), [voice.js](voice.js) |
| Native bridge | WKScriptMessageHandlerWithReply and JavaScript events | [mac.js](Native/mac.js), [Orbit.swift](Native/Orbit.swift) |
| Voice | AVFoundation audio engine and speech synthesis, Apple Speech on-device recognition | [Ear.swift](Native/Ear.swift), [Interrupt.swift](Native/Interrupt.swift) |
| Speaker matching | Accelerate/vDSP, pitch and spectral comparisons against three enrollment samples | [SpeakerProfile.swift](Native/SpeakerProfile.swift) |
| AI | Swift Foundation Models, Apple Intelligence, bounded recent context and selected local memories | [Orbit.swift](Native/Orbit.swift), [features.js](Native/features.js) |
| Mac integrations | NSWorkspace, IOKit, AppleScript, Shortcuts URLs, UserNotifications | [Controls.swift](Native/Controls.swift), [Orbit.swift](Native/Orbit.swift) |
| Meetings, screen and briefing | CoreAudio, ScreenCaptureKit, Vision OCR, EventKit, URLSession and Open-Meteo | [Services.swift](Native/Services.swift), [features.js](Native/features.js) |
| Reminder helper | Swift EventKit, bundled OrbitReminders executable | [Reminders.swift](Reminders.swift), [Reminders.plist](Reminders.plist) |
| Earlier localhost build | Python standard-library HTTP server, browser Web Speech, separate Swift helper and optional local Ollama fallback | [server.py](server.py), [Ask.swift](Ask.swift) |

### How a request travels

1. The Swift audio engine feeds Apple’s on-device recognizer. Optional speaker matching checks the audio features. Break mode and interruption rules decide which phrases reach the UI.
2. The JavaScript controller handles explicit commands first. It collects missing details and asks for confirmation when needed.
3. A supported Mac action goes through the native bridge. A general question goes to Foundation Models. Generated replies are treated as text and do not directly execute Mac commands.
4. Swift speaks the answer. The listener can detect an interruption during playback. Conversation mode starts its follow-up window when recognition resumes.

## Data and network boundaries

- Tasks, drafts, notes, explicit memories and preferences use WebKit local storage. The Chrome app has a separate store. JSON transfer covers tasks, notes and the draft. It is a plain-text export, not a full backup of settings, voice profiles or memories.
- The experimental voice filter saves numerical features in UserDefaults. Orbit processes audio in memory. Wake words and voice matching are not reliable identity checks.
- Reminder identifiers live under `~/Library/Application Support/Orbit`. Apple Reminders may sync through the user’s configured account.
- Native speech and AI use local Apple frameworks. No paid API key or Codex usage is needed to run Orbit. Apple may require initial model downloads. Weather is disabled in 1.5. Browser searches and selected apps or shortcuts can use the network.
- Screen reading and Calendar need macOS permissions. OCR sees visible text and cannot infer everything in a photograph or diagram. Explanations use up to 3,000 characters of screen text.

## Build and verification

Verified development environment: macOS 26.5, arm64, Swift 6.3.3, Python 3.12.10 and Node.js 24.22.3. The native deployment target is macOS 26.0. The build uses zsh, Swift command-line tools, Python for packaging, and local ad hoc signing. Node runs the JavaScript tests.

Quit Orbit Preview before rebuilding. The build script compiles the helper, assembles the resources and installs the signed preview.

```sh
cd ~/Orbit
./Native/build.command
open "$HOME/Applications/Orbit Preview.app"
```

Run checks from the source folder. The packaged UI test loads the installed bundle.

```sh
cd ~/Orbit
codesign --verify --deep --strict "$HOME/Applications/Orbit Preview.app"
node Native/test.cjs
node test.cjs
node tools/test-mobile.cjs
python3 test_server.py
out=$(mktemp -d)
swiftc Native/Interrupt.swift Native/Tests/InterruptTests.swift -o "$out/interrupt"
"$out/interrupt"
swiftc -O Native/SpeakerProfile.swift Native/Tests/SpeakerTests.swift -o "$out/speaker"
"$out/speaker"
"$HOME/Applications/Orbit Preview.app"/Contents/MacOS/Orbit --check-model
```

## Verification checklist

### Automated checks

- [x] Installed app signature and bundle integrity
- [x] Simulated native and browser conversations
- [x] Five Python server tests
- [x] Swift interruption tests and synthetic voice comparisons

### Live checks confirmed on the owner’s Mac for 1.4 only

- [x] Apple Intelligence responses and full speech rewrites
- [x] Background listening and microphone recovery after switching apps
- [x] Voice interruptions and speaker echo handling
- [x] Voice enrollment and filtering of other speakers
- [x] Meeting detection during calls
- [x] macOS permission prompts and notifications
- [x] Calendar integration
- [x] Screen text recognition (OCR)
- [x] Weather lookup
- [x] Startup at login

### Test history and limitations

The earlier development workspace probe returned `MODEL_SERVICE`. The owner subsequently confirmed that the desktop checks passed. The workspace probe was not rerun for this documentation update.

Meeting detection relies on a list of apps using the microphone. It may mistake dictation for a call or miss an unsupported app. The experimental voice filter can make mistakes and should not be used for authentication.
