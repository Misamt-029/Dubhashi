// Languages and the fixed phrases the app itself speaks.
// Hindi and Kannada are checked. Odia, Bengali and Assamese phrases
// should be reviewed by native speakers before real use.

export const LANGS = {
  'hi-IN': { s: 'hi', name: 'Hindi', native: 'हिन्दी', voice: 'hi-IN' },
  'od-IN': { s: 'od', name: 'Odia', native: 'ଓଡ଼ିଆ', voice: 'or-IN' },
  'bn-IN': { s: 'bn', name: 'Bengali', native: 'বাংলা', voice: 'bn-IN' },
  'as-IN': { s: 'as', name: 'Assamese', native: 'অসমীয়া', voice: 'as-IN' },
  'kn-IN': { s: 'kn', name: 'Kannada', native: 'ಕನ್ನಡ', voice: 'kn-IN' },
  'en-IN': { s: 'en', name: 'English', native: 'English', voice: 'en-IN' },
};

export const PATIENT_LANGS = ['hi-IN', 'od-IN', 'bn-IN', 'as-IN'];
export const DOCTOR_LANGS = ['kn-IN', 'en-IN'];

// Languages the speech model may detect that we process as another one.
export const TREAT_AS = { 'mai-IN': 'hi-IN', 'ur-IN': 'hi-IN', 'ne-IN': 'hi-IN' };

export const short = (code) => LANGS[code]?.s || 'en';

export const T = {
  askLang: {
    hi: 'अपनी भाषा में कुछ बोलिए।',
    od: 'ଆପଣଙ୍କ ଭାଷାରେ କିଛି କୁହନ୍ତୁ।',
    bn: 'আপনার ভাষায় কিছু বলুন।',
    as: 'আপোনাৰ ভাষাত কিবা কওক।',
    kn: 'ರೋಗಿಗೆ ಅವರ ಭಾಷೆಯಲ್ಲಿ ಮಾತಾಡಲು ಹೇಳಲಾಗುತ್ತಿದೆ.',
    en: 'Asking the patient to speak in their own language.',
  },
  greet: {
    hi: 'ठीक है। अब अपनी तकलीफ़ डॉक्टर को बताइए।',
    od: 'ଠିକ ଅଛି। ଏବେ ଡାକ୍ତରଙ୍କୁ ଆପଣଙ୍କ ସମସ୍ୟା କୁହନ୍ତୁ।',
    bn: 'ঠিক আছে। এবার ডাক্তারকে আপনার সমস্যা বলুন।',
    as: 'ঠিক আছে। এতিয়া ডাক্তৰক আপোনাৰ সমস্যা কওক।',
    kn: 'ರೋಗಿಯ ಭಾಷೆ ಪತ್ತೆಯಾಗಿದೆ. ನೀವು ಮಾತು ಆರಂಭಿಸಬಹುದು.',
    en: 'Patient language detected. You can begin.',
  },
  noise: {
    hi: 'बहुत शोर है, थोड़ा पास आकर बोलिए।',
    od: 'ବହୁତ ଶବ୍ଦ ହେଉଛି, ଟିକେ ପାଖକୁ ଆସି କୁହନ୍ତୁ।',
    bn: 'খুব আওয়াজ হচ্ছে, একটু কাছে এসে বলুন।',
    as: 'বহুত হুলস্থুল, অলপ ওচৰলৈ আহি কওক।',
    kn: 'ಹಿನ್ನೆಲೆ ಗದ್ದಲ ಜಾಸ್ತಿ ಇದೆ. ಏನನ್ನೂ ಅನುವಾದಿಸಲಾಗಿಲ್ಲ.',
    en: 'Too much background noise. Nothing was translated.',
  },
  repeat: {
    hi: 'माफ़ कीजिए, ठीक से समझ नहीं आया। फिर से बोलिए।',
    od: 'କ୍ଷମା କରିବେ, ଠିକ୍ ବୁଝିପାରିଲି ନାହିଁ। ପୁଣି କୁହନ୍ତୁ।',
    bn: 'দুঃখিত, ঠিক বুঝতে পারিনি। আবার বলুন।',
    as: 'ক্ষমা কৰিব, ভালদৰে বুজি নাপালোঁ। আকৌ কওক।',
    kn: 'ಕ್ಷಮಿಸಿ, ಸರಿಯಾಗಿ ಅರ್ಥ ಆಗಲಿಲ್ಲ. ಮತ್ತೆ ಹೇಳಿ.',
    en: "Sorry, I didn't catch that. Please say it again.",
  },
  heardQ: {
    hi: 'क्या आपने यह कहा:',
    od: 'ଆପଣ କ’ଣ ଏହା କହିଲେ:',
    bn: 'আপনি কি এটা বললেন:',
    as: 'আপুনি এইটো ক’লে নেকি:',
    kn: 'ನೀವು ಹೀಗೆ ಹೇಳಿದಿರಾ:',
    en: 'Did you say:',
  },
  confirmQ: { hi: 'सही है?', od: 'ଠିକ୍ ତ?', bn: 'ঠিক আছে?', as: 'ঠিক নে?', kn: 'ಸರಿನಾ?', en: 'Is that right?' },
  confirmed: {
    hi: 'ठीक है। आपकी दवाइयों की जानकारी आपके फ़ोन पर भेजी जा रही है।',
    od: 'ଠିକ ଅଛି। ଆପଣଙ୍କ ଔଷଧ ବିବରଣୀ ଆପଣଙ୍କ ଫୋନକୁ ପଠାଯାଉଛି।',
    bn: 'ঠিক আছে। আপনার ওষুধের তথ্য আপনার ফোনে পাঠানো হচ্ছে।',
    as: 'ঠিক আছে। আপোনাৰ ঔষধৰ তথ্য আপোনাৰ ফোনলৈ পঠোৱা হৈছে।',
    kn: 'ರೋಗಿ ಔಷಧಿ ವಿವರಗಳನ್ನು ಖಚಿತಪಡಿಸಿದ್ದಾರೆ.',
    en: 'The patient confirmed the prescription.',
  },
  notUnderstood: {
    kn: 'ರೋಗಿಗೆ ಅರ್ಥ ಆಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಹೇಳಿ.',
    en: "Patient didn't understand. Please repeat.",
    hi: 'कोई बात नहीं, डॉक्टर फिर से समझाएँगे।',
    od: 'ଚିନ୍ତା ନାହିଁ, ଡାକ୍ତର ପୁଣି ବୁଝାଇବେ।',
    bn: 'চিন্তা নেই, ডাক্তার আবার বুঝিয়ে দেবেন।',
    as: 'চিন্তা নাই, ডাক্তৰে আকৌ বুজাই দিব।',
  },
  askName: {
    hi: 'नमस्ते! मैं दुभाषी हूँ। आपकी बातें कहीं सेव नहीं होंगी। अपनी भाषा में अपना नाम और उम्र बताइए।',
    od: 'ନମସ୍କାର! ମୁଁ ଦୁଭାଷୀ। ଆପଣଙ୍କ ଭାଷାରେ ନାମ ଆଉ ବୟସ କୁହନ୍ତୁ।',
    bn: 'নমস্কার! আমি দুভাষী। নিজের ভাষায় আপনার নাম আর বয়স বলুন।',
    as: 'নমস্কাৰ! মই দুভাষী। নিজৰ ভাষাত আপোনাৰ নাম আৰু বয়স কওক।',
    kn: 'ರೋಗಿಗೆ ಹೆಸರು ಮತ್ತು ವಯಸ್ಸು ಹೇಳಲು ಕೇಳಲಾಗುತ್ತಿದೆ.',
    en: 'Asking the patient for their name and age.',
  },
  askPhone: {
    hi: 'अपना मोबाइल नंबर बताइए। दवाइयों की जानकारी उसी पर भेजेंगे। फ़ोन नहीं है तो "नहीं" बोलिए।',
    kn: 'ರೋಗಿಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಕೇಳಲಾಗುತ್ತಿದೆ.',
    en: 'Asking for a mobile number, so the medicine summary can be sent to her phone.',
  },
  phoneAgain: {
    hi: 'नंबर पूरा नहीं सुनाई दिया। धीरे-धीरे दस अंक बोलिए।',
    kn: 'ಸಂಖ್ಯೆ ಪೂರ್ತಿ ಕೇಳಿಸಲಿಲ್ಲ. ಮತ್ತೆ ಕೇಳಲಾಗುತ್ತಿದೆ.',
    en: "Didn't get all 10 digits. Asking again.",
  },
  stillThere: {
    hi: 'मैं सुन रहा हूँ। आराम से, अपनी भाषा में बोलिए।',
    kn: 'ಉತ್ತರ ಬಂದಿಲ್ಲ. ಮತ್ತೆ ಕೇಳಲಾಗುತ್ತಿದೆ.',
    en: 'No reply yet. Asking again gently.',
  },
  tapYesNo: {
    hi: 'बोल नहीं पा रहे? स्क्रीन पर हाँ या नहीं दबाइए।',
    kn: 'ರೋಗಿಗೆ ಹೌದು / ಇಲ್ಲ ಬಟನ್ ತೋರಿಸಲಾಗಿದೆ.',
    en: 'Showing big Yes / No buttons on screen.',
  },
  startHeard: {
    hi: 'ठीक है, शुरू करते हैं।',
    kn: 'ಸರಿ, ಶುರು ಮಾಡೋಣ.',
    en: "Okay, let's begin.",
  },
  allergyAsk: {
    hi: 'एक ज़रूरी बात: क्या आपको किसी दवाई से एलर्जी है? हो तो उस दवाई का नाम बताइए, नहीं तो "नहीं" बोलिए।',
    kn: 'ಔಷಧಿ ಓದುವ ಮೊದಲು ರೋಗಿಗೆ ಅಲರ್ಜಿ ಬಗ್ಗೆ ಕೇಳಲಾಗುತ್ತಿದೆ.',
    en: 'Asking the patient about allergies before reading the prescription back.',
  },
  allergyRemind: {
    kn: 'ಡಾಕ್ಟರ್, allergy ಬಗ್ಗೆ ಕೇಳಿಲ್ಲ. ನಾನು patient ಅನ್ನು ಕೇಳುತ್ತೇನೆ.',
    en: 'Doctor, allergies were not asked. I will ask the patient first.',
    hi: 'डॉक्टर ने एलर्जी के बारे में नहीं पूछा। मैं पूछ रहा हूँ।',
  },
  noAllergy: {
    hi: 'ठीक है, कोई एलर्जी नहीं।',
    kn: 'ರೋಗಿಗೆ ಯಾವುದೇ allergy ಇಲ್ಲ.',
    en: 'The patient has no allergies.',
  },
  askProblem: {
    hi: 'धन्यवाद। अब बताइए, आपको क्या तकलीफ़ है?',
    od: 'ଧନ୍ୟବାଦ। ଏବେ କୁହନ୍ତୁ, ଆପଣଙ୍କର କ’ଣ ଅସୁବିଧା?',
    bn: 'ধন্যবাদ। এবার বলুন, আপনার কী সমস্যা?',
    as: 'ধন্যবাদ। এতিয়া কওক, আপোনাৰ কি অসুবিধা?',
    kn: 'ರೋಗಿಗೆ ಸಮಸ್ಯೆ ಏನು ಎಂದು ಕೇಳಲಾಗುತ್ತಿದೆ.',
    en: 'Asking the patient what the problem is.',
  },
  regWrong: {
    hi: 'कोई बात नहीं। फिर से अपना नाम और उम्र बताइए।',
    od: 'ଚିନ୍ତା ନାହିଁ। ପୁଣି ଆପଣଙ୍କ ନାମ ଆଉ ବୟସ କୁହନ୍ତୁ।',
    bn: 'কোনো ব্যাপার না। আবার আপনার নাম আর বয়স বলুন।',
    as: 'কোনো কথা নাই। আকৌ আপোনাৰ নাম আৰু বয়স কওক।',
    kn: 'ವಿವರ ತಪ್ಪಾಗಿದೆ. ಮತ್ತೆ ಕೇಳಲಾಗುತ್ತಿದೆ.',
    en: 'Details were wrong. Asking again.',
  },
  intro: {
    hi: 'नमस्ते! मैं दुभाषी हूँ। डॉक्टर से बात करने में मैं आपकी मदद करूँगा। आप अपनी भाषा में बोलिए, मैं डॉक्टर को उनकी भाषा में बताऊँगा। आपकी बातें कहीं सेव नहीं होंगी। आख़िर में आपकी दवाइयों की पूरी जानकारी आपके फ़ोन पर भी आ जाएगी।',
    od: 'ନମସ୍କାର! ମୁଁ ଦୁଭାଷୀ। ଡାକ୍ତରଙ୍କ ସହ କଥା ହେବାରେ ମୁଁ ଆପଣଙ୍କୁ ସାହାଯ୍ୟ କରିବି। ଆପଣ ନିଜ ଭାଷାରେ କୁହନ୍ତୁ। ଶେଷରେ ଆପଣଙ୍କ ଔଷଧ ବିବରଣୀ ଆପଣଙ୍କ ଫୋନକୁ ମଧ୍ୟ ଆସିବ।',
    bn: 'নমস্কার! আমি দুভাষী। ডাক্তারের সঙ্গে কথা বলতে আমি আপনাকে সাহায্য করব। আপনি নিজের ভাষায় বলুন। শেষে আপনার ওষুধের সব তথ্য আপনার ফোনেও চলে আসবে।',
    as: 'নমস্কাৰ! মই দুভাষী। ডাক্তৰৰ সৈতে কথা পাতিবলৈ মই আপোনাক সহায় কৰিম। আপুনি নিজৰ ভাষাত কওক। শেষত আপোনাৰ ঔষধৰ সকলো তথ্য আপোনাৰ ফোনলৈও আহিব।',
    kn: 'ದುಭಾಷಿ ರೋಗಿಗೆ ತನ್ನನ್ನು ಪರಿಚಯಿಸಿಕೊಂಡಿದೆ. ಕೊನೆಯಲ್ಲಿ ಸಾರಾಂಶ ಅವರ ಫೋನ್‌ಗೆ ಹೋಗುತ್ತದೆ.',
    en: 'Dubhashi introduced itself to the patient and told her the summary will come to her phone.',
  },
  paused: {
    hi: 'दुभाषी अभी रुका हुआ है।',
    od: 'ଦୁଭାଷୀ ଏବେ ବିରତିରେ ଅଛି।',
    bn: 'দুভাষী এখন থেমে আছে।',
    as: 'দুভাষী এতিয়া ৰৈ আছে।',
    kn: 'ದುಭಾಷಿ ಈಗ ನಿಲ್ಲಿಸಲಾಗಿದೆ.',
    en: 'Dubhashi is paused. Nothing is being heard.',
  },
  noMeds: { hi: 'कोई दवाई नहीं लिखी गई', od: 'କୌଣସି ଔଷଧ ଲେଖାଯାଇନାହିଁ', bn: 'কোনো ওষুধ লেখা হয়নি', as: 'কোনো ঔষধ লিখা হোৱা নাই', kn: 'ಯಾವ ಔಷಧಿಯೂ ಬರೆದಿಲ್ಲ', en: 'No medicines prescribed' },
  listenSub: { hi: 'आपकी भाषा में, जितनी बार चाहें', od: 'ଆପଣଙ୍କ ଭାଷାରେ, ଯେତେ ଥର ଚାହାଁନ୍ତି', bn: 'আপনার ভাষায়, যতবার চান', as: 'আপোনাৰ ভাষাত, যিমান বাৰ বিচাৰে', kn: 'ನಿಮ್ಮ ಭಾಷೆಯಲ್ಲಿ, ಎಷ್ಟು ಬಾರಿ ಬೇಕಾದರೂ', en: 'In your language, as often as you like' },
  hello: { hi: 'नमस्ते', od: 'ନମସ୍କାର', bn: 'নমস্কার', as: 'নমস্কাৰ', kn: 'ನಮಸ್ಕಾರ', en: 'Hello' },
  takeAsShown: { hi: 'जैसा दिखाया है, वैसे लीजिए', od: 'ଯେମିତି ଦେଖାଯାଇଛି, ସେମିତି ନିଅନ୍ତୁ', bn: 'যেমন দেখানো আছে, তেমন খান', as: 'যিদৰে দেখুওৱা হৈছে, তেনেকৈ খাওক', kn: 'ತೋರಿಸಿದಂತೆ ತೆಗೆದುಕೊಳ್ಳಿ', en: 'Take as shown' },
  tellDoctors: { hi: 'यह हर डॉक्टर को बताइए', od: 'ଏହା ପ୍ରତି ଡାକ୍ତରଙ୍କୁ କୁହନ୍ତୁ', bn: 'এটা প্রত্যেক ডাক্তারকে বলুন', as: 'এইটো প্ৰতিজন ডাক্তৰক কওক', kn: 'ಇದನ್ನು ಪ್ರತಿ ವೈದ್ಯರಿಗೂ ಹೇಳಿ', en: 'Tell every doctor about this' },
  deskReady: {
    hi: 'नमस्ते। डॉक्टर आपकी बात सुन रहे हैं। आप अपनी भाषा में बोलिए।',
    od: 'ନମସ୍କାର। ଡାକ୍ତର ଆପଣଙ୍କ କଥା ଶୁଣୁଛନ୍ତି। ଆପଣଙ୍କ ଭାଷାରେ କୁହନ୍ତୁ।',
    bn: 'নমস্কার। ডাক্তার আপনার কথা শুনছেন। নিজের ভাষায় বলুন।',
    as: 'নমস্কাৰ। ডাক্তৰে আপোনাৰ কথা শুনিছে। নিজৰ ভাষাত কওক।',
    kn: 'ಕಿಯೋಸ್ಕ್‌ನಿಂದ ರೋಗಿಯ ವಿವರಗಳು ಬಂದಿವೆ. ನೀವು ಮಾತು ಆರಂಭಿಸಬಹುದು.',
    en: "The patient's details are in from the kiosk. You can begin.",
  },
  tokenReady: {
    hi: 'आपका टोकन नंबर {n} है। कमरा नंबर {r} में जाइए।',
    od: 'ଆପଣଙ୍କ ଟୋକେନ ନମ୍ବର {n}। ରୁମ ନମ୍ବର {r}କୁ ଯାଆନ୍ତୁ।',
    bn: 'আপনার টোকেন নম্বর {n}। {r} নম্বর ঘরে যান।',
    as: 'আপোনাৰ টোকেন নম্বৰ {n}। {r} নম্বৰ কোঠালৈ যাওক।',
    kn: 'ಟೋಕನ್ {n} ಮುದ್ರಿಸಲಾಗಿದೆ. ಕೊಠಡಿ {r}.',
    en: 'Token {n} printed. Room {r}.',
  },
  tapToTalk: {
    hi: 'यहाँ दबाइए, फिर अपनी भाषा में बोलिए।',
    od: 'ଏଠାରେ ଦବାନ୍ତୁ, ତା’ପରେ ନିଜ ଭାଷାରେ କୁହନ୍ତୁ।',
    bn: 'এখানে চাপুন, তারপর নিজের ভাষায় বলুন।',
    as: 'ইয়াত টিপক, তাৰ পিছত নিজৰ ভাষাত কওক।',
    kn: 'ಇಲ್ಲಿ ಒತ್ತಿ, ನಂತರ ನಿಮ್ಮ ಭಾಷೆಯಲ್ಲಿ ಮಾತಾಡಿ.',
    en: 'Tap here, then speak in your language.',
  },
  justSpeak: {
    hi: 'बस बोलिए। स्क्रीन छूने की ज़रूरत नहीं।',
    od: 'କେବଳ କୁହନ୍ତୁ। ସ୍କ୍ରିନ ଛୁଇଁବା ଦରକାର ନାହିଁ।',
    bn: 'শুধু বলুন। স্ক্রিন ছোঁয়ার দরকার নেই।',
    as: 'কেৱল কওক। স্ক্ৰীণ চুব নালাগে।',
    kn: 'ಮಾತಾಡಿ ಸಾಕು. ಪರದೆ ಮುಟ್ಟುವ ಅಗತ್ಯವಿಲ್ಲ.',
    en: "Just speak. You don't need to touch the screen.",
  },
  goToRoom: { hi: 'कमरा नंबर', od: 'ରୁମ ନମ୍ବର', bn: 'ঘর নম্বর', as: 'কোঠা নম্বৰ', kn: 'ಕೊಠಡಿ', en: 'Room' },
  // Patient summary page
  yourMeds: { hi: 'आपकी दवाइयाँ', od: 'ଆପଣଙ୍କ ଔଷଧ', bn: 'আপনার ওষুধ', as: 'আপোনাৰ ঔষধ', kn: 'ನಿಮ್ಮ ಔಷಧಿಗಳು', en: 'Your medicines' },
  morning: { hi: 'सुबह', od: 'ସକାଳ', bn: 'সকাল', as: 'পুৱা', kn: 'ಬೆಳಿಗ್ಗೆ', en: 'Morning' },
  afternoon: { hi: 'दोपहर', od: 'ମଧ୍ୟାହ୍ନ', bn: 'দুপুর', as: 'দুপৰীয়া', kn: 'ಮಧ್ಯಾಹ್ನ', en: 'Afternoon' },
  night: { hi: 'रात', od: 'ରାତି', bn: 'রাত', as: 'ৰাতি', kn: 'ರಾತ್ರಿ', en: 'Night' },
  afterFood: { hi: 'खाने के बाद', od: 'ଖାଇବା ପରେ', bn: 'খাবারের পরে', as: 'খোৱাৰ পিছত', kn: 'ಊಟದ ನಂತರ', en: 'After food' },
  beforeFood: { hi: 'खाने से पहले', od: 'ଖାଇବା ପୂର୍ବରୁ', bn: 'খাবারের আগে', as: 'খোৱাৰ আগত', kn: 'ಊಟದ ಮೊದಲು', en: 'Before food' },
  days: { hi: 'दिन', od: 'ଦିନ', bn: 'দিন', as: 'দিন', kn: 'ದಿನ', en: 'days' },
  forDays: { hi: 'दिन तक', od: 'ଦିନ ପର୍ଯ୍ୟନ୍ତ', bn: 'দিন ধরে', as: 'দিনলৈ', kn: 'ದಿನಗಳ ಕಾಲ', en: 'days' },
  nextVisit: { hi: 'फिर कब आना है', od: 'ପୁଣି କେବେ ଆସିବେ', bn: 'আবার কবে আসবেন', as: 'পুনৰ কেতিয়া আহিব', kn: 'ಮತ್ತೆ ಯಾವಾಗ ಬರಬೇಕು', en: 'Next visit' },
  ifNotBetter: {
    hi: 'दिन में ठीक न हों तो फिर आइए',
    od: 'ଦିନରେ ଭଲ ନହେଲେ ପୁଣି ଆସନ୍ତୁ',
    bn: 'দিনে ভালো না হলে আবার আসুন',
    as: 'দিনত ভাল নহ’লে আকৌ আহক',
    kn: 'ದಿನದಲ್ಲಿ ಸರಿ ಆಗದಿದ್ದರೆ ಮತ್ತೆ ಬನ್ನಿ',
    en: 'days, come back if not better',
  },
  alsoDo: { hi: 'और ध्यान रखें', od: 'ଆଉ ଧ୍ୟାନ ଦିଅନ୍ତୁ', bn: 'আরও মনে রাখবেন', as: 'লগতে মনত ৰাখিব', kn: 'ಇದನ್ನೂ ನೆನಪಿಡಿ', en: 'Also remember' },
  allergy: { hi: 'एलर्जी', od: 'ଆଲର୍ଜି', bn: 'অ্যালার্জি', as: 'এলাৰ্জি', kn: 'ಅಲರ್ಜಿ', en: 'Allergy' },
  listen: { hi: 'सुनिए', od: 'ଶୁଣନ୍ତୁ', bn: 'শুনুন', as: 'শুনক', kn: 'ಕೇಳಿ', en: 'Listen' },
  note: {
    hi: 'यह आपके डॉक्टर की बात का अनुवाद है। कोई सवाल हो तो डॉक्टर से पूछिए।',
    od: 'ଏହା ଆପଣଙ୍କ ଡାକ୍ତରଙ୍କ କଥାର ଅନୁବାଦ। ପ୍ରଶ୍ନ ଥିଲେ ଡାକ୍ତରଙ୍କୁ ପଚାରନ୍ତୁ।',
    bn: 'এটি আপনার ডাক্তারের কথার অনুবাদ। প্রশ্ন থাকলে ডাক্তারকে জিজ্ঞাসা করুন।',
    as: 'এইটো আপোনাৰ ডাক্তৰৰ কথাৰ অনুবাদ। প্ৰশ্ন থাকিলে ডাক্তৰক সোধক।',
    kn: 'ಇದು ನಿಮ್ಮ ವೈದ್ಯರ ಮಾತಿನ ಅನುವಾದ. ಪ್ರಶ್ನೆಗಳಿದ್ದರೆ ವೈದ್ಯರನ್ನು ಕೇಳಿ.',
    en: 'This is a translation of what your doctor said. Please ask your doctor if you have questions.',
  },
  scan: {
    hi: 'अपने फ़ोन से स्कैन कीजिए और अपनी दवाइयों की जानकारी सुनिए',
    od: 'ଆପଣଙ୍କ ଫୋନରେ ସ୍କାନ କରନ୍ତୁ ଏବଂ ଔଷଧ ବିବରଣୀ ଶୁଣନ୍ତୁ',
    bn: 'আপনার ফোনে স্ক্যান করুন আর ওষুধের তথ্য শুনুন',
    as: 'আপোনাৰ ফোনেৰে স্কেন কৰক আৰু ঔষধৰ তথ্য শুনক',
    kn: 'ನಿಮ್ಮ ಫೋನ್‌ನಲ್ಲಿ ಸ್ಕ್ಯಾನ್ ಮಾಡಿ',
    en: 'Scan with your phone to hear your medicines',
  },
};

export const fmt = (str, vars = {}) => (str || '').replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));

export const tr = (key, lang) => {
  const row = T[key] || {};
  return row[short(lang)] ?? row.en ?? '';
};

// Turns a phrase row into a message text object.
export const phrase = (key, vars) => Object.fromEntries(Object.entries(T[key] || {}).map(([k, v]) => [k, fmt(v, vars)]));

const YES = /^(haan|han|ha|hā|हाँ|हां|हा|हान|जी|ji|yes|yeah|ok|okay|सही|sahi|ठीक|ठिक|बिल्कुल|bilkul|correct|right|ঠিক|হ্যাঁ|হ্যা|হয়|হয়|হয়|ହଁ|ହଁ|ହ|ಹೌದು|ಹೂಂ|ಸರಿ|theek|thik)(?=$|[\s,.!?।…])/i;
const NO = /^(nahi|nahin|nai|na|नहीं|नही|ना|no|nope|না|নহয়|নহয়|ନା|ନାହିଁ|ಇಲ್ಲ|illa)(?=$|[\s,.!?।…])/i;

// Reads a short spoken answer as yes, no or neither.
export function yesNo(text) {
  const t = (text || '').trim().replace(/^[\s,.!?।…-]+/, '');
  if (NO.test(t)) return 'no';
  if (YES.test(t)) return 'yes';
  return null;
}
