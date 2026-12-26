# Susurro

A web app that listens for Spanish, ignores English, and speaks the translation, with a different voice for each person. Everything runs in the browser on the phone.

- `app.js`: the screen, microphone, voices and pass-through
- `ears.js`: a worker that only listens and detects speech, so nothing is missed during translation
- `translate.js`: a second worker that checks the language, writes down the Spanish and tells people apart
- `english.js`: a third worker that turns each finished sentence into English while the next is being written down
- `pieces.js`: splits text into the word pieces the translation model uses
- `gemini.js`: the optional online translator, using Google's free Gemini allowance. The key stays in the browser it's typed into
- `who.js`: cuts sound into chunks and recognizes voices for the online translator
- `logic.js`: when to translate, language choice, grouping voices, choosing English voices
- `capture.js`: turns microphone sound into 16 kHz frames
- `sw.js`: keeps a copy for use without internet, and adds the headers that let the translator use several processor cores
- `engine/`: compiled code and small models, with the source in `engine/source`

Built from [whisper.cpp](https://github.com/ggml-org/whisper.cpp) (MIT), [Silero VAD](https://github.com/snakers4/silero-vad) (MIT) and [Resemblyzer](https://github.com/resemble-ai/Resemblyzer) (Apache 2.0). Spanish is written down by OpenAI's Whisper (MIT), downloaded from Hugging Face on first use. English comes from [Mozilla's Firefox translation model](https://mozilla.github.io/translations/) (MPL 2.0, unchanged, in `engine/mt`).
