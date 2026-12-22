# An Audience with Napoleon

A fullscreen-capable conversation with Napoleon at Longwood House, Saint Helena. Type a question, choose a topic or select an event in the archive timeline. The portrait is a modern illustration. Napoleon’s dialogue is drawn from the group’s historical research.

## Open the app

Extract the ZIP first and install Node.js 20 or newer with npm. The Node.js LTS installer is available at https://nodejs.org.

| System | Launcher |
| --- | --- |
| Windows | Double-click **start-windows.cmd** in the extracted folder. |
| macOS | Double-click **Start Napoleon.command** in the extracted folder. |

The launcher installs dependencies on the first run, runs the tests and opens the app in your default browser. Keep the terminal window open. Press Control-C in that window to stop the server.

You can also open a terminal in the extracted folder and run these commands:

```sh
npm ci
npm test
npm start
```

If PowerShell blocks `npm.ps1`, use Command Prompt or replace `npm` with `npm.cmd` in the commands above. Visit http://127.0.0.1:3001 after `npm start`. The direct launcher chooses a free local port automatically. Install requires internet access. The conversation, portrait and timeline run locally after setup.

## Reading and voice

Choose **Reading & voice** in the header to enlarge the conversation text or hear Napoleon's replies in the rendered voice recordings (`client/assets/voice/`, named `<dialogue id>-<low|neutral|high>.mp3`, plus `-locked` for refusals). Replies without a recording use an installed English system voice. Narration is off by default. If the browser has no local English voice, the full transcript remains visible and the voice toggle is unavailable. **Mute voice** stops playback. Use **Fullscreen** for a demo and Escape to return to the browser window.

Keyboard users can skip straight to the conversation. Dialogs support Escape and return focus when closed. Speaker names, the respect meter, lock requirements and turn effects have text labels. A screen reader can read new replies from the transcript. On phones, **Explore** opens both topics and the timeline.

## Demo the conversation

| Action | What you should see |
| --- | --- |
| Select **Joséphine** at the start | Napoleon declines. The score stays at 0 and the audience continues. |
| Type **hello** | Respect rises to +1. Another greeting does not award the point again. |
| Choose **Coronation quiz**, then **1804** | The correct answer adds +2. You become a General and Joséphine opens. |
| Select **Joséphine** | Napoleon answers and offers follow-up questions. |
| Choose **Reforms**, then **Reflections** | The Civil Code adds +1. At +4 the reflections branch closes the audience with the best ending. |
| Begin a new audience and type **You are short** three times | Respect falls to −5 and Napoleon dismisses you. |
| Ask **What is Wi-Fi?** in a new audience | Napoleon replies in character and offers ways back to historical topics. |

Refresh the current tab to resume an audience. Sessions expire after 30 minutes of inactivity or when the server stops.

## How the project works

| Location | Responsibility |
| --- | --- |
| `client/audience.js`, `client/style.css` | React components, transcript, fullscreen and responsive layout |
| `client/explore.js`, `client/useVoice.js` | Archive timeline and topic navigation, plus opt-in local narration |
| `client/useAudience.js`, `client/chatApi.js` | Request state, session recovery and same-origin API calls |
| `server/src/app.js`, `server/src/sessions.js` | Express routes, request validation, rate limiting and in-memory session storage |
| `server/src/audience.js` | Keyword matching, chapter and follow-up choices, topic requirements, respect, tone and endings |
| `server/src/data/audience/` | The group's 13 original dialogue files, rules, references and expected results |
| `server/tests/` | Original prototype cases, supplied data fixtures and integration checks |

The React client sends a choice ID or a typed message. Express validates the request, applies it to that session and returns the next scripted reply and updated state. Topic and timeline shortcuts use the same server-side rules as follow-ups and typed questions. The server records score changes, rank changes and chapter unlocks with the transcript. The code uses no runtime language model or outside AI service.

`npm test` runs 38 tests, including the group's dialogue fixtures, checks of all 180 authored choices at different respect levels, and HTTP route tests using a real Express application with an in-process connection. The original group prototype can still be run by pointing `SCRIPT_FILE` to `server/src/data/napoleon.json` from the project root. See [COURSEWORK.md](COURSEWORK.md) for the brief checklist and video plan.

## Team

Group 29, Software Engineering 26/27, Bournemouth University.

| Member | Contribution |
|---|---|
| Lennon Williams | Helped with the backend, research and JSON dialogue |
| Jakob Howard-Real | Completed the backend |
| Sameer Miah | Completed the frontend |
| Abdullaal Rahman | Research and JSON dialogue, and helped with the frontend |

The group shared its work as files and moved the combined project to GitHub on 22 December 2026, so the commit history does not show each member's individual work.
