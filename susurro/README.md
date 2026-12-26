# Susurro

A web app that listens for Spanish, ignores English, and speaks the translation, with a different voice for each person. Everything runs in the browser on the phone. Needs iOS 26 or later for good speed.

- `app.js`: the screen, microphone, voices and pass-through
- `ears.js`: a worker that only listens and detects speech (Silero VAD, MIT), so nothing is missed during translation
- `worker.js`: a second worker for the language check and translation (Whisper, MIT), telling people apart (WeSpeaker, CC BY 4.0)
- `logic.js`: phrase cutting, language choice, grouping voices, choosing English voices
- `capture.js`: turns microphone sound into 16 kHz frames
