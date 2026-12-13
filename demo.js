// Demo mode: a scripted patient journey that runs with no mic and no API key.
// It goes through the same app actions that live mode uses, in three scenes:
// the reception kiosk, the doctor's desk and the patient's phone.

export function createRunner() {
  let paused = false;
  let skip = false;
  let cancelled = false;
  const hold = async () => {
    while (paused && !cancelled) await new Promise((res) => setTimeout(res, 80));
    if (cancelled) throw new Error('cancelled');
  };
  return {
    get paused() { return paused; },
    pause() { paused = true; },
    resume() { paused = false; },
    next() { skip = true; },
    cancel() { cancelled = true; },
    check() { if (cancelled) throw new Error('cancelled'); },
    async wait(ms) {
      let left = ms;
      while (left > 0) {
        if (cancelled) throw new Error('cancelled');
        if (skip) break;
        await new Promise((res) => setTimeout(res, 80));
        if (!paused) left -= 80;
      }
      skip = false;
      await hold();
    },
    // Runs speech; "next" or cancel cuts it short. Pausing pauses the audio itself.
    async race(p, onSkip) {
      let stop = false;
      const watch = (async () => {
        while (!stop) {
          if (skip || cancelled) { onSkip?.(); return; }
          await new Promise((res) => setTimeout(res, 80));
        }
      })();
      await Promise.race([p, watch]);
      stop = true;
      skip = false;
      await hold();
    },
  };
}

export const SCENES = [
  { key: 'kiosk', title: 'At the reception kiosk', place: 'Reception kiosk', where: 'A touch-free screen at the OP counter', line: 'Sunita registers by speaking Hindi. Nobody types and there is no form to read.' },
  { key: 'desk', title: "At the doctor's desk", place: "Doctor's desk", where: "A tablet on the doctor's table", line: 'Dr. Kavya speaks Kannada, Sunita speaks Hindi. Dubhashi interprets both ways.' },
  { key: 'phone', title: "On Sunita's phone", place: "Patient's phone", where: 'Opens from a QR code, no app needed', line: 'Her medicines in Hindi, with a voice note she can replay at home.' },
];

export const DEMO_NAMES = { patient: 'Sunita', doctor: 'Dr. Kavya' };

export const DEMO_PATIENT = {
  name: 'Sunita Devi',
  age: '29',
  lang: 'Hindi (Bhojpuri accent)',
  complaint: 'Stomach pain for 3 days, fever at night',
  dept: 'General OPD',
  token: '047',
};

export const DEMO_SUMMARY = {
  lang: 'hi-IN',
  name: 'Sunita Devi',
  localName: 'सुनीता',
  token: '047',
  doctor: 'डॉ. काव्या',
  hospital: 'District Hospital, Bengaluru',
  meds: [{ name: 'Paracetamol 500 mg', local: 'पैरासिटामोल 500 mg', times: ['morning', 'afternoon', 'night'], food: 'after', days: 3 }],
  extra: ['ORS ज़्यादा पीजिए'],
  followUp: 5,
  allergy: 'पेनिसिलिन',
  voice:
    'सुनीता जी, आपकी दवाई पैरासिटामोल 500 mg है। दिन में तीन बार, सुबह, दोपहर और रात, खाने के बाद, तीन दिन तक लीजिए। ORS ज़्यादा पीजिए। पाँच दिन में ठीक न हों तो फिर आइए। आपको पेनिसिलिन से एलर्जी है, यह हर डॉक्टर को बताइए।',
};

export const DEMO_CHIPS = [
  { k: 'med', en: 'Paracetamol 500 mg', p: 'पैरासिटामोल 500 mg' },
  { k: 'freq', en: '3 times a day', p: 'दिन में 3 बार' },
  { k: 'food', en: 'After food', p: 'खाने के बाद' },
  { k: 'days', en: 'For 3 days', p: '3 दिन तक' },
  { k: 'extra', en: 'Plenty of ORS', p: 'ज़्यादा ORS' },
  { k: 'fu', en: 'Review in 5 days', p: '5 दिन बाद' },
  { k: 'allergy', en: 'Allergy: Penicillin', p: 'एलर्जी: पेनिसिलिन', warn: true },
];

const PAIN = {
  src: 'hi',
  hi: 'तीन दिन से पेट में दर्द है, रात को बुखार आता है।',
  kn: 'ಮೂರು ದಿನಗಳಿಂದ ಹೊಟ್ಟೆ ನೋವು ಇದೆ, ರಾತ್ರಿ ಜ್ವರ ಬರುತ್ತದೆ.',
  en: 'Stomach pain for three days, fever at night.',
};

// ---------- Scene 1: reception kiosk ----------
// The kiosk is self-service: it asks, the patient answers, it reads the
// details back, and the token prints once he says yes. No clerk typing.
export async function kioskScene(A) {
  A.reset();
  A.setPatientLang(null);
  A.view('register');
  await A.chapter(0);
  A.narrate('Sunita, a garment factory worker from Bihar, walks up to the kiosk. Dubhashi greets her and asks her name, in four languages.');
  await A.app('askName', { speakIn: ['hi-IN'] });
  A.narrate('She answers in Hindi. Dubhashi detects her language and fills the form as she speaks.');
  await A.say('patient', {
    src: 'hi',
    hi: 'मेरा नाम सुनीता देवी है। मैं उनतीस साल की हूँ।',
    kn: 'ನನ್ನ ಹೆಸರು ಸುನೀತಾ ದೇವಿ. ನನಗೆ ಇಪ್ಪತ್ತೊಂಬತ್ತು ವರ್ಷ.',
    en: 'My name is Sunita Devi. I am 29.',
  }, { detect: 'hi-IN' });
  await A.fill({ name: DEMO_PATIENT.name, age: DEMO_PATIENT.age, lang: DEMO_PATIENT.lang });
  await A.app('askProblem', { speakIn: ['hi-IN'] });
  await A.say('patient', PAIN);
  await A.fill({ complaint: DEMO_PATIENT.complaint });
  A.narrate('Before printing anything, Dubhashi reads her details back to her.');
  await A.readback({
    hi: 'सुनीता देवी, उनतीस साल। तीन दिन से पेट में दर्द और रात को बुखार। सही है?',
    kn: 'ವಿವರಗಳನ್ನು ರೋಗಿಗೆ ಓದಿ ಹೇಳಲಾಗುತ್ತಿದೆ.',
    en: 'Reading the details back to the patient.',
  });
  await A.say('patient', { src: 'hi', hi: 'हाँ, सही है।', kn: 'ಹೌದು, ಸರಿ ಇದೆ.', en: 'Yes, that is right.' });
  A.narrate('She says yes. Her token prints, and Dubhashi tells her where to go.');
  A.token(DEMO_PATIENT.token);
  await A.app('tokenReady', { speakIn: ['hi-IN'], vars: { n: DEMO_PATIENT.token, r: '4' }, kind: 'ok' });
  await A.wait(2400);
}

// ---------- Scene 2: doctor's desk ----------
// The doctor starts and ends the conversation with a tap. Everything in
// between is voice: each turn is spoken, then said again by Dubhashi.
export async function deskScene(A) {
  A.prepDesk(DEMO_PATIENT, 'hi-IN');
  A.view('ready');
  await A.chapter(1);
  A.narrate("Sunita's details are already here from the kiosk. Dr. Kavya taps the button in the middle to start.");
  await A.wait(2600);
  await A.tap('start');
  A.view('consult');
  await A.wait(900);
  A.narrate('Dubhashi speaks first. It tells Sunita who it is, and that the summary will come to her phone.');
  await A.app('intro', { speakIn: ['hi-IN'] });
  await A.wait(900);

  A.narrate('Dr. Kavya asks in Kannada. Dubhashi hears it is the doctor, and says it to Sunita in Hindi.');
  await A.say('doctor', {
    src: 'kn',
    kn: 'ನಮಸ್ಕಾರ. ಮೂರು ದಿನದಿಂದ ಹೊಟ್ಟೆ ನೋವು ಇದೆ ಅಲ್ವಾ? ವಾಂತಿ ಅಥವಾ ಭೇದಿ ಆಗಿದೆಯಾ?',
    hi: 'नमस्ते। तीन दिन से पेट में दर्द है न? क्या उल्टी या दस्त हुए हैं?',
    en: 'Hello. Stomach pain for three days, right? Any vomiting or loose motions?',
  });

  A.narrate('The corridor gets noisy. Instead of guessing, Dubhashi asks her to come closer.');
  await A.noise(true);
  await A.app('noise', { kind: 'warn', speakIn: ['hi-IN'] });
  await A.wait(1400);
  await A.noise(false);

  A.narrate('Sunita answers in Hindi. Dubhashi says it to the doctor in Kannada, and flags her allergy.');
  await A.say('patient', {
    src: 'hi',
    hi: 'हाँ, कल दो बार उल्टी हुई। और मुझे पेनिसिलिन से एलर्जी है।',
    kn: 'ಹೌದು, ನಿನ್ನೆ ಎರಡು ಸಲ ವಾಂತಿ ಆಯಿತು. ಮತ್ತು ನನಗೆ ಪೆನಿಸಿಲಿನ್ ಅಲರ್ಜಿ ಇದೆ.',
    en: 'Yes, I vomited twice yesterday. And I am allergic to penicillin.',
  });
  A.chips([DEMO_CHIPS[6]]);
  await A.wait(800);

  A.narrate('Dr. Kavya prescribes. Dubhashi picks out the medicine, the dose and the timing.');
  await A.say('doctor', {
    src: 'kn',
    kn: 'ಇದು ಹೊಟ್ಟೆ ಸೋಂಕು ಇರಬಹುದು. ಪ್ಯಾರಸಿಟಮಾಲ್ 500 mg ದಿನಕ್ಕೆ ಮೂರು ಸಲ, ಊಟದ ನಂತರ, ಮೂರು ದಿನ ತಗೊಳ್ಳಿ. ORS ಜಾಸ್ತಿ ಕುಡಿಯಿರಿ. ಐದು ದಿನದಲ್ಲಿ ಸರಿ ಆಗದಿದ್ದರೆ ಮತ್ತೆ ಬನ್ನಿ.',
    hi: 'यह पेट का इन्फेक्शन हो सकता है। पैरासिटामोल 500 mg दिन में तीन बार, खाने के बाद, तीन दिन तक लीजिए। ORS ज़्यादा पीजिए। पाँच दिन में ठीक न हों तो फिर आइए।',
    en: 'This may be a stomach infection. Take Paracetamol 500 mg three times a day after food for three days. Drink plenty of ORS. Come back if not better in five days.',
  });
  A.chips(DEMO_CHIPS);
  await A.wait(1000);

  A.narrate("Before she leaves, Dubhashi reads the prescription back to her. She isn't sure, so the doctor is asked to repeat it.");
  await A.readback({
    hi: 'पैरासिटामोल 500 mg, दिन में तीन बार, खाने के बाद, तीन दिन तक। सही है?',
    kn: 'ರೋಗಿಗೆ ಔಷಧಿ ವಿವರ ಓದಿ ಹೇಳಲಾಗುತ್ತಿದೆ.',
    en: 'Reading the prescription back to the patient.',
  }, ['med', 'freq', 'food', 'days']);
  await A.say('patient', { src: 'hi', hi: 'नहीं… दो बार?', kn: 'ಇಲ್ಲ… ಎರಡು ಸಲನಾ?', en: 'No… twice?' });
  A.answer('no', ['freq']);
  await A.app('notUnderstood', {
    kind: 'alert',
    speakIn: ['kn-IN'],
    text: { kn: 'ರೋಗಿಗೆ ಅರ್ಥ ಆಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಹೇಳಿ.', en: "Sunita didn't understand. Please repeat.", hi: 'कोई बात नहीं, डॉक्टर फिर से समझाएँगी।' },
  });
  await A.wait(600);
  await A.say('doctor', {
    src: 'kn',
    kn: 'ದಿನಕ್ಕೆ ಮೂರು ಸಲ. ಬೆಳಿಗ್ಗೆ, ಮಧ್ಯಾಹ್ನ, ರಾತ್ರಿ, ಊಟದ ನಂತರ.',
    hi: 'दिन में तीन बार। सुबह, दोपहर और रात, खाने के बाद।',
    en: 'Three times a day: morning, afternoon and night, after food.',
  });
  await A.readback({
    hi: 'दिन में तीन बार। सुबह, दोपहर और रात। सही है?',
    kn: 'ಮತ್ತೆ ಓದಿ ಹೇಳಲಾಗುತ್ತಿದೆ.',
    en: 'Reading it back again.',
  }, ['freq', 'food']);
  await A.say('patient', { src: 'hi', hi: 'हाँ, समझ गई।', kn: 'ಹೌದು, ಅರ್ಥ ಆಯಿತು.', en: 'Yes, understood.' });
  A.answer('yes');
  A.narrate('She confirms. Dr. Kavya taps End visit to send everything to her phone.');
  await A.app('confirmed', { kind: 'ok', speakIn: ['hi-IN'] });
  await A.wait(1600);
  await A.tap('end');
  A.finish(DEMO_SUMMARY);
  A.narrate('A QR code opens on the desk. Sunita scans it with her own phone.');
  await A.wait(4500);
}

// ---------- Scene 3: patient's phone ----------
export async function phoneScene(A) {
  A.ensureSummary(DEMO_SUMMARY);
  A.view('summary');
  await A.chapter(2);
  A.narrate('Sunita scans the code with her own phone. Everything is in Hindi, and she can listen to it again at home.');
  await A.wait(1200);
  await A.playSummary();
  A.narrate('Speak your pain in your language. Go home sure of your medicine.');
  await A.wait(2500);
}

export const SCENE_FNS = [kioskScene, deskScene, phoneScene];

export async function runJourney(A, from = 0) {
  for (let i = from; i < SCENE_FNS.length; i++) await SCENE_FNS[i](A);
}
