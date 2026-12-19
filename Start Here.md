# Orbit Preview

In Finder press Command-Shift-G, enter ~/Applications and open Orbit Preview. The app runs on Apple Silicon with macOS 26. It has its own window and a menu-bar item. It needs no browser, Terminal window, API account or web server.

## Orbit 1.5 · Assistant settings

Quit the previous Orbit from its menu bar and open ~/Applications/Orbit Preview.app. Choose a name, color and input mode. Text mode leaves the microphone off. Select **Assistant settings** below the voice controls. Check your previous microphone and speech permissions if macOS asks again.

1. **Meeting mode** is automatic by default. Orbit checks about every three seconds for microphone use by recognized browsers and calling apps. This can include dictation and can miss calls using other audio processes. The manual switch keeps Orbit quiet until you turn it off. Use it for important meetings. Voice input and speech pause during meetings, but Mac notifications have separate settings.
2. **Your voice** is opt-in. Turn on Hands-free in a quiet room, choose Set up my voice and read the three prompts one at a time. Wait for each prompt to advance. Voice features are stored in local app preferences, not a recording. This experimental filter uses pitch and spectral characteristics. It can reject short commands or accept someone else. It cannot authenticate identity. Use the checkbox to disable it or Delete profile to remove it.
3. **Memory** saves only details you choose to remember. Try “Orbit, remember that I prefer short morning meetings” or “Remember my project Atlas launches in March”. Confirm the save. Say “What do you remember about me?” or “Forget Atlas”. Use Assistant settings to edit or clear saved facts. Memories are separate from notes and from the current conversation. They can be included in relevant queries to the local model.
4. **Screen text** works one capture at a time. Say “Orbit, read my screen” or “Explain my screen”. Move the pointer to the desired display and confirm. Hide sensitive material first. The app excludes its own windows, so text behind Orbit may be visible. macOS may require Screen Recording permission and an app restart. OCR runs on your Mac. Captures are not written to disk. Extracted text clears after two minutes, when a meeting or break starts, or when you choose Clear now. Explanation uses up to 3,000 characters with Apple Intelligence. This reads visible text, not photographs or the contents of hidden documents.
5. **Morning briefing** works on demand or at a scheduled local time. Star tasks to prioritize them. Optionally enable Apple Calendar and approve access when prompted. Automatic delivery waits up to 90 minutes for Orbit to be available.
6. **Proactive reminders** are off until enabled. Between 9 AM and 6 PM local time Orbit checks on starred, overdue or unscheduled work at most once every 90 minutes. Within five minutes say “Orbit, snooze it for ten minutes” or “Orbit, mark it done”. Confirm to save.
7. **Personality** controls AI tone, humor and answer length. Preset commands keep short predictable replies. Test local AI in Apple Reminders & local intelligence. If the model service fails, most deterministic voice commands, the timer, local memory and transcription still work.
8. **Follow-ups** include “Make it shorter”, “Say that again”, “Explain that again” and “Continue where you stopped”. After an interruption Orbit uses the last available word position for spoken answers. Fresh explanations and generated continuations need the local model.

## Quick actions in Orbit Next

- **Tomorrow** lists up to five tasks due tomorrow and includes events when Calendar is enabled. Ask “What’s on my calendar tomorrow?” for events alone.
- Say “Move team review to tomorrow at 3 PM” using the exact task name. Confirm the proposed time.
- **Memories** opens your saved facts. Try “What do you remember about Atlas?” or “Update my memory about Atlas to Project Atlas launches in June”. Confirm before replacing the matching fact.
- Orbit Pocket can filter open, completed, overdue, priority and today’s tasks.

## Voice notes in Orbit Next

Choose a 5, 10, 20 or 30 second pause under **Assistant settings → Voice notes**. During review, say “polish it” for a local Apple Intelligence edit of up to 4,500 characters. Check the suggestion before saving. “Keep original” returns to the wording immediately before polishing.

Say “Orbit, take a note” and wait for the prompt. Dictate in several phrases. Say “review note” as a separate phrase or wait for your selected pause (ten seconds by default) after the last recognized phrase. Orbit reads the draft back. Say “Orbit, stop” to interrupt the readback and keep the draft open.

- If Orbit proposes dropping an opening like “let’s start by”, say “keep original” to restore it before editing.
- Say “change Friday to Monday”, “add after lunch”, “start over” or “continue”. For a complete replacement, say “make it say” followed by your new text.
- Say “save” or “yes” at review to commit, or “cancel note” to discard. Review expires after 90 seconds of inactivity. Pausing the mic or taking a break also discards an unconfirmed draft.
- Say “Orbit, edit my last note” to update the latest saved note in place after confirmation. This uses phrase matching and keeps your wording outside the requested change.

## Breaks and interruptions

In Orbit Next, enable **Hands-free**, **Conversation mode** and spoken replies. Type “How does solar power work?” While **SPEAKING · ASK A QUESTION** is visible, ask “How much would a home need?” without saying “stop” first. Orbit listens for question openings and conversational cues during AI answers. Nearby questions can also interrupt. Use **Take a break** around other people. For Mac actions or interruptions during other spoken messages, start with “Orbit”. If speaker audio masks your words, try headphones.

- Say “Take a break, Orbit” or select Take a break in the menu bar. The moon icon means Orbit is waiting for its name. It clears pending confirmations and follow-ups and suppresses spoken reminders. Enabled notifications still appear.
- Say “Orbit” or “Orbit, what time is it?” to resume. Break mode keeps the microphone active for local wake detection. Other people can wake Orbit by saying its name. For a private conversation, choose Pause listening to switch the mic off completely, then Resume listening from the menu.
- During a spoken answer, say “Orbit, stop” to interrupt and get the floor. Ask your question without repeating the name. You can also say “Orbit, what’s next?” in one go. Orbit compares recognized words with its own answer to reduce false interruptions. If speaker audio masks your voice, use headphones or select Stop speaking from the menu bar.

## First launch

1. For hands-free use, select Hands-free and allow microphone and speech recognition access. The filled circle next to Orbit in the menu bar indicates listening. If access was denied, open System Settings → Privacy & Security and check both Microphone and Speech Recognition.
2. Say “Orbit.” After the reply, ask “What’s on my schedule today?” Try “Orbit, take a note” and answer the follow-up prompts without another wake phrase.
3. In Apple Reminders & local intelligence, click Test local AI. Apple Intelligence must finish downloading before it can converse. If it reports a service error, test again after reopening Orbit. Tasks, notes and timers work without the model.
4. For automatic startup, check Open at login in Orbit’s menu. Approve in System Settings → General → Login Items & Extensions if requested. If registration failed, add ~/Applications/Orbit Preview.app under Open at Login manually.

## Privacy and availability

Orbit uses the Mac's on-device speech recognizer and Apple Foundation Models. It doesn't send prompts to a paid API. If no English recognition model is available, check English Dictation in System Settings → Keyboard. Typing still works. Recognition uses the microphone throughout listening and may use battery. Orbit discards unrelated transcriptions outside active commands. No recordings are saved by Orbit. The local model can receive the last exchange for follow-ups and up to five tasks and excerpts from two notes for personal schedule requests.

Conversation mode accepts the next utterance for 25 seconds after a spoken reply ends and recognition resumes. You can choose 15, 25, 40, or 60 seconds. Pause between words controls how long Orbit waits before treating a phrase as finished. Choose Long if it cuts you off. Say “that's all” or uncheck Conversation mode to return to wake-only commands. Anyone nearby can speak to Orbit. To turn the mic off, say “Orbit, stop listening” or choose Pause listening from the menu. Resume with the menu or Hands-free. Closing the window keeps Orbit running. Quit Orbit stops it. It cannot listen during sleep, shutdown or before login.

## Reminders and existing data

Enable Apple Reminders in the app to send new scheduled tasks to your default list. Allow permission when prompted and check notification settings for Reminders. Your default list may sync through iCloud. Check for successful sync before quitting. Changes made in Apple Reminders do not sync back.

The app stores its own tasks and notes. If you used the Chrome version, refresh the old Orbit page, expand Move tasks & notes and export JSON. Import the file in the same section of the Mac app. The backup is plain text. Close the old version to prevent duplicate alerts. The draft is imported as a saved note.


## Background listening and Mac controls in 1.2

Quit the old app from its menu bar before opening the update. Leave Hands-free, Conversation mode, and Ask “Anything else?” enabled. Say “Orbit, open a file” while working in another app. Select the file or say “Orbit, cancel”. After Orbit asks “Anything else?” say yes, make a new request directly, or say “No thanks”. Orbit returns to listening for its name after the window expires. To interrupt a spoken answer, start with “Orbit”. If the microphone fails to resume, choose Restart microphone in the Orbit menu. Check permissions again if macOS requests access after the update.

Try “Orbit, switch to Safari”, “Open Downloads”, “What is my battery level?”, “Set volume to 35 percent”, or “What apps are running?”. Apps are matched by installed name. “Search the web for…” opens a DuckDuckGo search in your browser after you confirm. Web searches are online.

For other actions, add a trusted existing shortcut by name in Mac controls & Shortcuts. Say “Orbit, run shortcut” followed by the name. Only add shortcuts safe for people near the microphone to trigger. Orbit asks before handing off to Shortcuts. Shortcuts can have their own permissions and use network services. Orbit cannot directly control every app or perform arbitrary actions.
