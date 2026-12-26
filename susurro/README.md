# Susurro

A web app that listens for Spanish, ignores English, and speaks the translation, with a different voice for each person. Everything runs in the browser on the phone.

- `app.js`: the screen, microphone, voices and pass-through
- `ears.js`: a worker that only listens and detects speech, so nothing is missed during translation
- `translate.js`: a second worker for the language check, the translation and telling people apart
- `logic.js`: when to translate, language choice, grouping voices, choosing English voices
- `capture.js`: turns microphone sound into 16 kHz frames
- `sw.js`: keeps a copy for use without internet, and adds the headers that let the translator use several processor cores
- `engine/`: compiled code and small models, with the source in `engine/source`

Built from [whisper.cpp](https://github.com/ggml-org/whisper.cpp) (MIT), [Silero VAD](https://github.com/snakers4/silero-vad) (MIT) and [Resemblyzer](https://github.com/resemble-ai/Resemblyzer) (Apache 2.0). The translation model is OpenAI's Whisper (MIT), downloaded from Hugging Face on first use.
