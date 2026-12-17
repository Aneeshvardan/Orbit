# Orbit on this Mac

Close any old Orbit window and stop the previous Terminal server with Control-C. Double-click **Start Orbit.command**. Keep its Terminal window open. Use the same Chrome profile and http://127.0.0.1:8765 each time so your task list stays available. A standalone HTML file and a different browser profile use separate storage.

## First conversation

1. Click **Speak** and say “Remind me to stretch.”
2. Wait for **Say a time**, then say “In ten minutes.”
3. When Orbit finishes speaking and shows **Say yes or no**, say “Yes, please,” “Cancel,” or “Make it in five minutes.” No second click is needed.
4. Enable **Hands-free** for “Hey Orbit” across tabs. Add **Conversation mode** for 15 seconds of follow-up listening after replies. Say “Stop listening” to end the session.

Speech recognition can hear other voices nearby. Turn off the mic when you want privacy. If Chrome loses the microphone, check site permissions and System Settings → Privacy & Security → Microphone. Use **Voice & microphone** to select a voice, preview it, or test the input device.

## Offline use

Tasks, notes, basic commands, timers and light editing work locally. The normal Chrome voice setting can send audio online. Select **Offline voice** before starting the mic for local-only recognition and playback. **Check voice pack** can offer to download a supported language with your permission. Try English US if English India is unavailable. If local speech is unavailable, type. Browser speech and timers may pause when Chrome suspends a page or your Mac sleeps.

Expand **Apple Reminders & local intelligence**. Enable Apple Intelligence in System Settings and allow the model to download. Click **Test local AI**. The model can answer questions, remember recent conversation turns, and revise speeches. If Apple Intelligence is unavailable, Orbit can also use an existing local Ollama chat model. Without a model, **Polish draft** does basic wording and punctuation fixes only. The notebook saves drafts locally. Use **Save revision as note** to keep both versions.

## Mac notifications

Enable **Send new timed tasks and timers to Apple Reminders**. Add a reminder several minutes ahead and allow macOS Reminders access when prompted. Check the sync status before closing Orbit. Enable notifications for Reminders in System Settings → Notifications. Use **Send upcoming tasks** for existing tasks. Orbit writes to your default list, which may use iCloud. Changes made in Apple Reminders do not sync back. Turning off the integration leaves existing Apple reminders in place. To avoid duplicate alerts, turn off Orbit’s browser alerts when using Mac notifications.

## Development

The app lives in ~/Orbit. Run node test.cjs and python3 test_server.py for the mock checks. Run ./build.sh to rebuild the Swift helpers on an Apple Silicon Mac with the macOS 26 SDK. The model check reported Apple Intelligence disabled during development. Test live microphone input, background listening, notification permissions and model responses on the Mac after setup.
