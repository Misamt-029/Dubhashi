# Dubhashi

**Speak your pain in your language. Go home sure of your medicine.**

Dubhashi is a hands-free voice interpreter for doctors and patients who don't share a language. It's built for OP counters and clinics in Karnataka, where many patients are migrant workers from Bihar, Odisha, West Bengal and Assam, and most doctors speak Kannada.

A 2026 study in Bengaluru found that all 25 patients surveyed had trouble talking to health workers, 98% of participants said no interpreter was available, and 48% of patients believed they were misdiagnosed or got no diagnosis because of language (Frontiers in Communication, vol. 11, 2026, DOI 10.3389/fcomm.2026.1848819).

Theme: **Healthcare access**

## One visit, three screens

Each part of the visit runs on its own device. They all live in this one app, on their own links:

| Link | Screen | Where it runs |
|---|---|---|
| `/#journey` | **Guided journey** | Plays one full visit, step by step, with narration. Start here. |
| `/#kiosk` | **Reception kiosk** | A touch-free portrait screen at the OP counter |
| `/#desk` | **Doctor's desk** | A tablet or phone on the doctor's table |
| `/#phone` | **Patient's phone** | Opens from the QR code. No app, no login |

Every screen resizes to its device: a tall kiosk, a landscape or portrait tablet, or a phone.

1. **Reception kiosk: OP registration by voice.** The patient says their name, age and problem in their own language. Dubhashi fills the form, reads the details back, and the token prints only when the patient says yes. It then tells the patient their token and room in their language. Nobody types.
2. **Doctor's desk: the consultation, both ways.** The patient's details arrive from the kiosk. The doctor taps the button in the middle to start, and Dubhashi introduces itself to the patient first. It then listens to both of them and works out who is speaking from the language: Kannada is the doctor, Hindi, Odia, Bengali or Assamese is the patient. Each side hears and reads the other in their own language.
3. **Prescription read-back.** When the doctor mentions a medicine, Dubhashi picks out the dose, times a day, food and days, reads it back to the patient and waits for "haan" or "nahi". If the patient says no, the doctor is asked to repeat.
4. **Patient's phone: the summary.** When the doctor taps End visit, a QR code opens a summary in the patient's language with icons and a voice version. Nothing is stored on a server: the summary travels inside the link.

The patient never touches a screen. Dubhashi only interprets. It never diagnoses or gives medical advice.

## When things go wrong

| Situation | What Dubhashi does |
|---|---|
| Noisy corridor | Warns "बहुत शोर है, थोड़ा पास आकर बोलिए" and doesn't translate. It raises its listening level to the new background. |
| Not sure what was heard | Reads back "क्या आपने यह कहा: …?" and waits for yes or no before translating. |
| Wrong speaker or language | The doctor can switch Auto / Doctor / Patient and pick the patient's language. Maithili is processed as Hindi. |
| Mixed languages | Code-mixed speech is handled by the speech model. Drug names and English medical words stay as they are. |
| Unclear numbers | Doses are never guessed. Anything the rules can't read clearly is left out of the read-back. |
| Patient says "nahi" at read-back | The unclear items turn red and the doctor sees "Patient didn't understand. Please repeat." |
| Medicine clashes with an allergy | If the patient mentioned an allergy (for example penicillin) and the doctor prescribes something from that group, the doctor is warned before the read-back. |
| Visit ended too early | If nothing was confirmed by the patient, the doctor is asked to confirm before ending. |
| Wrong details at the kiosk | If the patient says "nahi" at the kiosk read-back, it asks again instead of printing. |

## Run it with Docker (one command)

You need [Docker Desktop](https://www.docker.com/products/docker-desktop/).

```bash
docker compose up --build
```

Then open http://localhost:3000 and press **Watch a patient's journey**. No keys are needed: the app starts in demo mode, and live voice shows "key not set" until you add one. To turn on live voice:

```bash
SARVAM_API_KEY=your-key docker compose up --build
```

## Run it without Docker

You need [Node.js](https://nodejs.org) 18 or newer.

```bash
npm install
npm run dev
```

Open the link it prints (usually http://localhost:5173) and press **Watch a patient's journey**.

### Demo mode (no keys needed)

The app starts without any secret keys. The guided journey plays one scripted visit through every screen: voice registration at the kiosk, the consultation with a noise error and a "nahi" at read-back, the confirmation, and the summary on the patient's phone. The kiosk and desk pages each have their own **Play demo** button too.

### Three clear voices for the demo (recommended)

Without recorded audio, the demo uses the browser's built-in voices: a female voice for the patient, a lower female voice for the doctor, and a male voice for Dubhashi. To make the demo sound the same on every device, record it once with Sarvam:

```bash
npm run voices
```

This needs `SARVAM_API_KEY` in `.env`. It saves every demo line to `public/audio` with three different Sarvam voices, so you can always tell who is talking: `ritu` for Sunita (the patient), `kavya` for Dr. Kavya (the doctor) and `shubh` for Dubhashi (the interpreter). Change them in `speech-text.js`. Commit the `public/audio` folder and the demo uses these files everywhere. Punctuation such as question marks and quote marks is removed before anything is spoken.

### Live voice (optional)

1. Get an API key from [Sarvam AI](https://dashboard.sarvam.ai).
2. Start with Docker and the key: `SARVAM_API_KEY=your-key docker compose up --build`
3. Open the kiosk or the doctor's desk and press **Start live**. Allow the microphone.

The key stays on the server (`server.mjs`). The browser never sees it.

## Deploy (live link)

On [Vercel](https://vercel.com), choose **Add New, then Project** and import the repo. Vercel detects Vite by itself. Press **Deploy**. The deployed site runs in demo mode.

## How it's built

- **React + Vite**, no UI framework. One CSS file for the visual style (voice orb, glass cards, live captions).
- **Sarvam AI** for speech to text with language detection (`saaras:v4`), translation (`mayura:v1`, `sarvam-translate:v1` for Assamese) and text to speech (`bulbul:v3`).
- **Hands-free listening** in `voice.js`: it learns the room's quiet level, starts recording when someone speaks, stops after a short pause, and flags a noisy room.
- **Prescription details** in `extract.js` are picked out with simple rules from the English version of what the doctor said, so they're predictable and never invented.
- **QR summary** in `summary.js` puts the summary inside the link, so no database is needed.

```
docker-compose.yml      starts the app with one command
Dockerfile              builds the app and runs server.mjs
server.mjs              serves the app and the Sarvam proxy, no keys needed
index.html              page entry
main.jsx                starts the app
App.jsx                 app state, live voice flow, demo player
screens.jsx             home, guided journey, kiosk, desk and phone screens
ui.jsx                  voice orb, voice line, screen glow, icons
demo.js                 the scripted visit, in three scenes
voice.js                mic, voice activity detection, playback, voice choice
speech-text.js          text cleanup before speaking, voice per role
extract.js              prescription and registration details
i18n.js                 languages and the app's own phrases
summary.js              QR link encoding
styles.css              visual style and responsive layouts
make-demo-voice.mjs     records the demo lines with Sarvam (npm run voices)
```

## Limits

- This is a prototype. A translation mistake in a clinic can hurt someone, which is why the read-back step exists and why the doctor stays in charge.
- Speech recognition is weaker for strong accents and very noisy rooms.
- The app's own phrases in Odia, Bengali and Assamese should be checked by native speakers before real use.
- The REST speech API accepts clips under 30 seconds, so the app cuts long speech into shorter pieces.

## License

MIT
