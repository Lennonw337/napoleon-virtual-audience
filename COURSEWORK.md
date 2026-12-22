# Coursework evidence and demonstration plan

## Match the brief to the project

| Brief requirement | Evidence |
| --- | --- |
| React frontend and Express backend in JavaScript or TypeScript | JavaScript React components in `client/` and Express routes in `server/src/app.js`. Both run together locally from one origin. |
| Structured data and original conversation logic | The group’s 72 authored entries in 13 JSON files drive the engine. The server ranks matching phrases, checks prerequisites before changing state, and looks up the scripted response for the current respect band. |
| Meaningful interaction | The correct quiz answer can unlock Joséphine. Repeated insults end the audience. Reflections opens only at +4 or higher and leads to the best ending. |
| Responsive, well-designed interface | Desktop fills the browser window. The mobile archive uses a keyboard-accessible dialog. Reading controls offer larger text and optional local narration, and the transcript remains readable with sound off. |
| Meaningful frontend and backend integration | Requests use session IDs. The response carries the authoritative score, rank, mood, choices, locks and ending. Turn effects explain score changes and new topic access. The timeline routes to the same authored nodes. The frontend resumes the last audience in the same tab and displays connection failures. |
| Maintainable code and testing | Distinct UI, API, session and dialogue modules. The suite checks supplied examples, authored choices, score limits, lock state, both endings, session isolation and expiry, request validation, rate limiting and static assets. |
| Security and robustness | The server binds to loopback, validates one input field and bounds its length, uses security headers and rate limits, and keeps score and prerequisites server-side. React renders typed messages as text. |
| GitHub collaboration | Add genuine team evidence from your repository. Link the issues, commits, pull requests or reviews that show who designed, implemented and tested each part. |

## Six-minute demonstration

| Time | What to show |
| --- | --- |
| 0:00–0:35 | Introduce the Saint Helena setting and the interface. Show the portrait, fullscreen, respect meter and optional voice. |
| 0:35–1:20 | Select Joséphine at zero respect. Then type a greeting and repeat it to show the one-time award. |
| 1:20–2:10 | Open the coronation quiz. Show a wrong answer with no penalty, then reopen it and choose 1804. Point out the new rank and unlocked topic. |
| 2:10–3:05 | Explore Joséphine and a follow-up. Open the Civil Code from the timeline, show a historical source and reach the Reflections ending. |
| 3:05–3:45 | Restart and demonstrate the fallback or an unsupported modern term. Show the consequences of repeated insults and the dismissal. |
| 3:45–4:30 | Use a narrow viewport to show the archive dialog, large-text control and transcript. Demonstrate refresh and session recovery. |
| 4:30–5:25 | Show one JSON node, its matching or lock code, and the Express response that returns the next choices and respect. Explain how your group designed the authored conversation. |
| 5:25–6:00 | Show the passing test command and genuine GitHub contribution evidence. Keep the recording at or under six minutes. |

## Submission materials

- The **source ZIP** is supplied. Keep package lockfiles and exclude installed dependencies.
- Record the **six-minute MP4** using the live app and your own explanation.
- Use the **official Brightspace report template** for the group PDF. The maximum is 12 pages excluding references. Include the purpose and requirements, architecture, dialogue design, accessibility and responsiveness, test evidence, robustness, and GitHub collaboration. Use the relevant APA entries from `server/src/data/audience/references.json`.
- Each team member must complete their own **peer evaluation PDF**.
- Acknowledge Codex assistance with the React implementation and redesign, Express and dialogue integration, testing, documentation and the generated portrait. Describe the group's own contributions using your team's actual work and history. The app uses authored JSON for the conversation, and the portrait is a modern illustration. Local system narration reads the existing words.

The attached brief lists the deadline as **15 December 2026 at noon**. Use the dates and submission arrangements confirmed by your unit team.
