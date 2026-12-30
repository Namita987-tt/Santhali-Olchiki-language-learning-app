# Johar Language — PRD

## Original problem
Mobile-friendly, Duolingo-style platform to learn Santhali (Ol Chiki) and English through Bengali/English/Santhali. Gamified home (streaks, XP, goals), characters Jili/Marang/Piku, Santhali + English courses, vocabulary library, exercises, "Speak with Jili" (scripted role-plays), speaking practice (recordings stored ONLY on the phone), badges/hearts/levels, email+password and Google sign-in, admin content dashboard, culture/heritage + contributions, PWA.

## Key decisions
- App name: "Johar Language" (singular).
- Admin: ONLY baskeyd001@gmail.com, Google sign-in only, no password. Enforced server-side (core.is_owner). Temp admin deleted.
- Audio rules: Santhali plays ONLY verified native-speaker recordings (vocab_audio collection, linked to exact Ol Chiki + Roman); otherwise "Santhali audio coming soon". Never TTS for Santhali; AI voices never labelled native. English/Bengali: native recording first, else OpenAI TTS (tts-1, labelled "AI voice", cached). Controls: play/pause/replay/slow, regional variants.
- ChatGPT (gpt-5.4, Emergent key): AI voices EN/BN, admin word-suggest helper (saved as needs review), Ask Jili learner chat (40/day).
- Speak with Jili = scripted role-plays.

## Implemented
- 2026-12: App routing; auth (email/password + Google), onboarding, home, learn, lessons, vocabulary, alphabet, profile, settings.
- Owner-only admin security; rename to Johar Language.
- Audio system backend (audio_service.py, audio_routes.py: TTS + admin upload/replace/verify/delete) + new AudioButton player.
- Speaking practice page (/speaking) with consent, local recording, compare, saved-on-phone list.
- Heritage section (/heritage) built from user's HTML design: hero, stories search/filter, animated scenes, story dialog (+ per-story quiz), audio note, quiz, culture words.
- Admin dashboard (/admin) — Heritage stories tab: create/edit (EN/BN fields, category, characters, glyph, sources, note, quiz, live preview), status draft/needs_review/published, soft delete. Public page shows only published.
- Backend ready but NO UI yet: Ask Jili (ai_routes.py /api/ask/*), admin word AI suggest (/api/admin/ai/suggest-word).
- 2026-12-30: Admin "Word audio" tab (/admin/audio): per-language (Santhali/English/Bengali) list, search, filters (no verified audio / waiting / verified), add recording (record in browser or file) with native-speaker confirmation + optional verify-now, replace, verify/reject, edit region/speaker, delete. Learners hear only verified recordings.
- 2026-12-30: Bengali story support: "Missing Bengali" filter + "Bengali ✓" marker in admin stories, Bengali checklist in story editor (EN left / BN right), heritage page shows "বাংলা সংস্করণ শীঘ্রই আসছে" for Bengali readers when a story has no Bengali yet.

- 2026-12-30: Speak with Jili: /speak scene list (Santhali/English toggle, scenario icons, done ticks, 'being checked' chip for needs_review) + /speak/:cid chat player (Jili lines auto-reveal, shuffled reply choices, wrong-answer feedback, first-try scoring, hide/show meanings, English lines with labelled AI voice, Santhali 'audio coming soon' note, completion XP + confetti, talk again).

## Backlog (do one by one, user wants minimal credit use)
- P0: Admin tabs: Words (verify + AI helper), Contributions review, Lessons/questions, Users.
- P1: Contribute page (/contribute), Ask Jili chat UI (/ask), admin conversation editor.
- P2: Offline lesson fallback (PWA), full testing-agent e2e run.
