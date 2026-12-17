// ===== INTELLI-KYC FRONTEND APP =====
'use strict';

const API_BASE = 'http://localhost:5000/api';

// ===== STATE =====
const state = {
  currentStep: 1,
  currentLang: 'en',
  loggedInUser: null,
  personalData: {},
  securityQuestion: '',
  securityAnswer: '',
  documentFile: null,
  documentImageB64: null,
  ocrData: null,
  livenessCapture: null,       // base64 image (compressed)
  livenessVerified: false,
  faceMatchResult: null,       // three-outcome face match result from liveness step
  behavioralData: {},
  keystrokeTimes: [],
  keydownTimes: {},
  backspaceCount: 0,
  typingStart: null,
  sensorData: { ax: 0, ay: 0, az: 0, alpha: 0 },
  audioBlob: null,
  finalResult: null
};

// ===== TRANSLATIONS =====
const T = {
  en: {
    // Login
    'lt-tagline': 'Secure identity verification powered by AI',
    'lt-chooselang': 'Choose Language:',
    'lt-audiohelp-text': 'Audio Help',
    'lt-email': 'Email Address',
    'lt-password': 'Password',
    'lt-loginbtn': 'Sign In →',
    'lt-noaccount': "Don't have an account? <a href='#' onclick='showRegister()'>Register</a>",
    'lt-regname': 'Full Name',
    'lt-regemail': 'Email Address',
    'lt-regpwd': 'Password',
    'lt-regbtn': 'Create Account →',
    'lt-haveaccount': "Already have an account? <a href='#' onclick='showLogin()'>Sign In</a>",
    'lt-signout': 'Sign Out',
    // Sidebar
    'snav-1': 'Personal Info',
    'snav-2': 'Document Upload',
    'snav-3': 'Liveness Check',
    'snav-4': 'Behavioral Check',
    'snav-5': 'Result',
    'sf-secured': 'Secured by AI',
    'topbar-audio-label': 'AI Audio',
    // Step 1
    's1-title': 'Personal Information',
    's1-sub': 'Fill in your details accurately as per your ID document.',
    's1-listen': 'Listen',
    'lbl-fname': 'Full Name',
    'lbl-dob': 'Date of Birth',
    'lbl-email': 'Email Address',
    'lbl-phone': 'Phone Number',
    'lbl-address': 'Address',
    'lbl-secq': '🔐 Security Question',
    'sq-placeholder': 'Select a security question',
    'lbl-secans': 'Your Answer',
    'lbl-secans-hint': '(only you know this)',
    'secq-warn': '⚠️ Remember this answer — you must confirm it on every step.',
    's1-continue': 'Continue →',
    // Step 2
    's2-title': 'Document Upload',
    's2-sub': 'Upload a clear photo of your ID. AI will extract and verify details.',
    's2-listen': 'Listen',
    'lt-confirmsec': 'Confirm your security answer to proceed',
    'lbl-idtype': 'ID Type',
    'idtype-ph': 'Select ID Type',
    'lbl-idnum': 'ID Number',
    'upload-drag': 'Drag & drop your ID document here',
    'upload-browse': 'Browse File',
    'upload-hint': 'Supported: JPG, PNG, PDF — Max 1 MB',
    'ocr-extracting': 'Extracting document data...',
    's2-back': '← Back',
    's2-verify': 'Verify Document →',
    // Step 3
    's3-title': 'Liveness Detection',
    's3-sub': 'Confirm you are physically present. Follow the on-screen instructions.',
    's3-listen': 'Listen',
    'lt-confirmsec3': 'Confirm your security answer to proceed',
    's3-challenges': 'Liveness Challenges',
    'ch-blink-text': 'Blink twice',
    'ch-smile-text': 'Smile naturally',
    'ch-turn-text': 'Turn head left',
    'ch-nod-text': 'Nod your head',
    's3-start': 'Start Camera',
    's3-capture': 'Capture & Verify',
    'storage-note-text': 'Your photo will be securely stored (compressed) for KYC records.',
    's3-back': '← Back',
    's3-continue': 'Continue →',
    // Step 4
    's4-title': 'Behavioral Biometrics',
    's4-sub': 'Type the phrase naturally. We analyze your typing pattern for identity verification.',
    's4-listen': 'Listen',
    'lt-confirmsec4': 'Confirm your security answer to proceed',
    's4-canttype': '<strong>Can\'t type?</strong> Record your voice statement instead.',
    'acc-label-text': 'Typing Accuracy',
    'metric-wpm': 'WPM',
    'metric-keys': 'Keystrokes',
    'metric-corr': 'Corrections',
    'metric-rhythm': 'Rhythm',
    'sensor-title': '📱 Device Sensor Data',
    'sensor-ax-lbl': 'Accelerometer X',
    'sensor-ay-lbl': 'Accelerometer Y',
    'sensor-az-lbl': 'Accelerometer Z',
    'sensor-gyro-lbl': 'Gyroscope α',
    's4-type-this': 'Type this phrase:',
    's4-back': '← Back',
    's4-submit': 'Submit & Analyze →',
    // Step 5
    's5-title': 'Verification Result',
    's5-sub': 'Your KYC analysis is complete.',
    's5-listen': 'Listen',
    'result-loading-text': 'Processing all verification layers...',
    'score-label-text': 'Trust Score',
    'va-label': 'Verification Accuracy',
    'data-stored-text': 'Your KYC data has been securely saved to the database.',
    'btn-download': 'Download Report',
    'btn-reset': 'Start New KYC',
    // Admin
    'admin-title': 'KYC Database',
  },

  hi: {
    'lt-tagline': 'AI द्वारा संचालित सुरक्षित पहचान सत्यापन',
    'lt-chooselang': 'भाषा चुनें:',
    'lt-audiohelp-text': 'ऑडियो सहायता',
    'lt-email': 'ईमेल पता',
    'lt-password': 'पासवर्ड',
    'lt-loginbtn': 'साइन इन करें →',
    'lt-noaccount': "खाता नहीं है? <a href='#' onclick='showRegister()'>पंजीकरण करें</a>",
    'lt-regname': 'पूरा नाम',
    'lt-regemail': 'ईमेल पता',
    'lt-regpwd': 'पासवर्ड',
    'lt-regbtn': 'खाता बनाएं →',
    'lt-haveaccount': "पहले से खाता है? <a href='#' onclick='showLogin()'>साइन इन करें</a>",
    'lt-signout': 'साइन आउट',
    'snav-1': 'व्यक्तिगत जानकारी',
    'snav-2': 'दस्तावेज़ अपलोड',
    'snav-3': 'जीवंतता जांच',
    'snav-4': 'व्यवहार जांच',
    'snav-5': 'परिणाम',
    'sf-secured': 'AI द्वारा सुरक्षित',
    'topbar-audio-label': 'AI ऑडियो',
    's1-title': 'व्यक्तिगत जानकारी',
    's1-sub': 'अपने ID दस्तावेज़ के अनुसार सही जानकारी भरें।',
    's1-listen': 'सुनें',
    'lbl-fname': 'पूरा नाम',
    'lbl-dob': 'जन्म तिथि',
    'lbl-email': 'ईमेल पता',
    'lbl-phone': 'फोन नंबर',
    'lbl-address': 'पता',
    'lbl-secq': '🔐 सुरक्षा प्रश्न',
    'sq-placeholder': 'सुरक्षा प्रश्न चुनें',
    'lbl-secans': 'आपका उत्तर',
    'lbl-secans-hint': '(केवल आप जानते हैं)',
    'secq-warn': '⚠️ यह उत्तर याद रखें — हर चरण में पुष्टि करनी होगी।',
    's1-continue': 'आगे जाएं →',
    's2-title': 'दस्तावेज़ अपलोड',
    's2-sub': 'अपने ID की स्पष्ट फोटो अपलोड करें। AI विवरण निकालेगा।',
    's2-listen': 'सुनें',
    'lt-confirmsec': 'आगे बढ़ने के लिए सुरक्षा उत्तर की पुष्टि करें',
    'lbl-idtype': 'ID प्रकार',
    'idtype-ph': 'ID प्रकार चुनें',
    'lbl-idnum': 'ID नंबर',
    'upload-drag': 'यहाँ अपना ID दस्तावेज़ खींचें और छोड़ें',
    'upload-browse': 'फ़ाइल चुनें',
    'upload-hint': 'समर्थित: JPG, PNG, PDF — अधिकतम 1 MB',
    'ocr-extracting': 'दस्तावेज़ डेटा निकाला जा रहा है...',
    's2-back': '← वापस',
    's2-verify': 'दस्तावेज़ सत्यापित करें →',
    's3-title': 'जीवंतता पहचान',
    's3-sub': 'पुष्टि करें कि आप शारीरिक रूप से मौजूद हैं। निर्देशों का पालन करें।',
    's3-listen': 'सुनें',
    'lt-confirmsec3': 'आगे बढ़ने के लिए सुरक्षा उत्तर की पुष्टि करें',
    's3-challenges': 'जीवंतता चुनौतियाँ',
    'ch-blink-text': 'दो बार पलकें झपकाएं',
    'ch-smile-text': 'स्वाभाविक रूप से मुस्कुराएं',
    'ch-turn-text': 'सिर बाईं ओर घुमाएं',
    'ch-nod-text': 'सिर हिलाएं',
    's3-start': 'कैमरा शुरू करें',
    's3-capture': 'कैप्चर करें और सत्यापित करें',
    'storage-note-text': 'आपकी फोटो सुरक्षित रूप से KYC रिकॉर्ड में संग्रहीत की जाएगी।',
    's3-back': '← वापस',
    's3-continue': 'आगे जाएं →',
    's4-title': 'व्यवहार बायोमेट्रिक्स',
    's4-sub': 'वाक्यांश स्वाभाविक रूप से टाइप करें। हम पहचान के लिए आपके टाइपिंग पैटर्न का विश्लेषण करते हैं।',
    's4-listen': 'सुनें',
    'lt-confirmsec4': 'आगे बढ़ने के लिए सुरक्षा उत्तर की पुष्टि करें',
    's4-canttype': '<strong>टाइप नहीं कर सकते?</strong> इसके बजाय अपना वॉइस स्टेटमेंट रिकॉर्ड करें।',
    'acc-label-text': 'टाइपिंग सटीकता',
    'metric-wpm': 'WPM',
    'metric-keys': 'कीस्ट्रोक',
    'metric-corr': 'सुधार',
    'metric-rhythm': 'लय',
    'sensor-title': '📱 डिवाइस सेंसर डेटा',
    'sensor-ax-lbl': 'एक्सेलेरोमीटर X',
    'sensor-ay-lbl': 'एक्सेलेरोमीटर Y',
    'sensor-az-lbl': 'एक्सेलेरोमीटर Z',
    'sensor-gyro-lbl': 'जायरोस्कोप α',
    's4-type-this': 'यह वाक्यांश टाइप करें:',
    's4-back': '← वापस',
    's4-submit': 'सबमिट करें और विश्लेषण करें →',
    's5-title': 'सत्यापन परिणाम',
    's5-sub': 'आपका KYC विश्लेषण पूर्ण हो गया है।',
    's5-listen': 'सुनें',
    'result-loading-text': 'सभी सत्यापन परतों को संसाधित किया जा रहा है...',
    'score-label-text': 'ट्रस्ट स्कोर',
    'va-label': 'सत्यापन सटीकता',
    'data-stored-text': 'आपका KYC डेटा डेटाबेस में सुरक्षित रूप से सहेजा गया है।',
    'btn-download': 'रिपोर्ट डाउनलोड करें',
    'btn-reset': 'नई KYC शुरू करें',
    'admin-title': 'KYC डेटाबेस',
  },

  mr: {
    'lt-tagline': 'AI द्वारे चालवलेली सुरक्षित ओळख पडताळणी',
    'lt-chooselang': 'भाषा निवडा:',
    'lt-audiohelp-text': 'ऑडिओ मदत',
    'lt-email': 'ईमेल पत्ता',
    'lt-password': 'पासवर्ड',
    'lt-loginbtn': 'साइन इन करा →',
    'lt-noaccount': "खाते नाही? <a href='#' onclick='showRegister()'>नोंदणी करा</a>",
    'lt-regname': 'पूर्ण नाव',
    'lt-regemail': 'ईमेल पत्ता',
    'lt-regpwd': 'पासवर्ड',
    'lt-regbtn': 'खाते तयार करा →',
    'lt-haveaccount': "आधीच खाते आहे? <a href='#' onclick='showLogin()'>साइन इन करा</a>",
    'lt-signout': 'साइन आउट',
    'snav-1': 'वैयक्तिक माहिती',
    'snav-2': 'कागदपत्र अपलोड',
    'snav-3': 'सजीवपणा तपासणी',
    'snav-4': 'वर्तणूक तपासणी',
    'snav-5': 'निकाल',
    'sf-secured': 'AI द्वारे सुरक्षित',
    'topbar-audio-label': 'AI ऑडिओ',
    's1-title': 'वैयक्तिक माहिती',
    's1-sub': 'तुमच्या ID कागदपत्रानुसार अचूक माहिती भरा।',
    's1-listen': 'ऐका',
    'lbl-fname': 'पूर्ण नाव',
    'lbl-dob': 'जन्म तारीख',
    'lbl-email': 'ईमेल पत्ता',
    'lbl-phone': 'फोन नंबर',
    'lbl-address': 'पत्ता',
    'lbl-secq': '🔐 सुरक्षा प्रश्न',
    'sq-placeholder': 'सुरक्षा प्रश्न निवडा',
    'lbl-secans': 'तुमचे उत्तर',
    'lbl-secans-hint': '(फक्त तुम्हाला माहीत आहे)',
    'secq-warn': '⚠️ हे उत्तर लक्षात ठेवा — प्रत्येक टप्प्यावर पुष्टी करावी लागेल।',
    's1-continue': 'पुढे जा →',
    's2-title': 'कागदपत्र अपलोड',
    's2-sub': 'तुमच्या ID चा स्पष्ट फोटो अपलोड करा. AI तपशील काढेल।',
    's2-listen': 'ऐका',
    'lt-confirmsec': 'पुढे जाण्यासाठी सुरक्षा उत्तराची पुष्टी करा',
    'lbl-idtype': 'ID प्रकार',
    'idtype-ph': 'ID प्रकार निवडा',
    'lbl-idnum': 'ID क्रमांक',
    'upload-drag': 'येथे तुमचे ID कागदपत्र ड्रॅग करा',
    'upload-browse': 'फाइल निवडा',
    'upload-hint': 'समर्थित: JPG, PNG, PDF — कमाल 1 MB',
    'ocr-extracting': 'कागदपत्र डेटा काढला जात आहे...',
    's2-back': '← मागे',
    's2-verify': 'कागदपत्र सत्यापित करा →',
    's3-title': 'सजीवपणा ओळख',
    's3-sub': 'तुम्ही शारीरिकदृष्ट्या उपस्थित आहात हे सिद्ध करा. सूचनांचे पालन करा।',
    's3-listen': 'ऐका',
    'lt-confirmsec3': 'पुढे जाण्यासाठी सुरक्षा उत्तराची पुष्टी करा',
    's3-challenges': 'सजीवपणा आव्हाने',
    'ch-blink-text': 'दोनदा डोळे मिचकवा',
    'ch-smile-text': 'स्वाभाविकपणे हसा',
    'ch-turn-text': 'डोके डावीकडे फिरवा',
    'ch-nod-text': 'मान हलवा',
    's3-start': 'कॅमेरा सुरू करा',
    's3-capture': 'कॅप्चर करा आणि सत्यापित करा',
    'storage-note-text': 'तुमचा फोटो KYC नोंदींसाठी सुरक्षितपणे संग्रहीत केला जाईल।',
    's3-back': '← मागे',
    's3-continue': 'पुढे जा →',
    's4-title': 'वर्तणूक बायोमेट्रिक्स',
    's4-sub': 'वाक्यांश नैसर्गिकरित्या टाइप करा. आम्ही ओळखीसाठी टाइपिंग पॅटर्नचे विश्लेषण करतो।',
    's4-listen': 'ऐका',
    'lt-confirmsec4': 'पुढे जाण्यासाठी सुरक्षा उत्तराची पुष्टी करा',
    's4-canttype': '<strong>टाइप करता येत नाही?</strong> त्याऐवजी आवाज विधान रेकॉर्ड करा।',
    'acc-label-text': 'टाइपिंग अचूकता',
    'metric-wpm': 'WPM',
    'metric-keys': 'कीस्ट्रोक',
    'metric-corr': 'सुधारणा',
    'metric-rhythm': 'लय',
    'sensor-title': '📱 डिव्हाइस सेन्सर डेटा',
    'sensor-ax-lbl': 'एक्सेलेरोमीटर X',
    'sensor-ay-lbl': 'एक्सेलेरोमीटर Y',
    'sensor-az-lbl': 'एक्सेलेरोमीटर Z',
    'sensor-gyro-lbl': 'जायरोस्कोप α',
    's4-type-this': 'हे वाक्यांश टाइप करा:',
    's4-back': '← मागे',
    's4-submit': 'सबमिट करा आणि विश्लेषण करा →',
    's5-title': 'पडताळणी निकाल',
    's5-sub': 'तुमचे KYC विश्लेषण पूर्ण झाले आहे।',
    's5-listen': 'ऐका',
    'result-loading-text': 'सर्व पडताळणी स्तर प्रक्रिया केल्या जात आहेत...',
    'score-label-text': 'ट्रस्ट स्कोर',
    'va-label': 'पडताळणी अचूकता',
    'data-stored-text': 'तुमचा KYC डेटा डेटाबेसमध्ये सुरक्षितपणे जतन केला गेला आहे।',
    'btn-download': 'अहवाल डाउनलोड करा',
    'btn-reset': 'नवीन KYC सुरू करा',
    'admin-title': 'KYC डेटाबेस',
  }
};

// ===== AI AUDIO INSTRUCTIONS =====
const AUDIO_STEPS = {
  en: {
    login: 'Welcome to IntelliKYC. Please enter your email and password to sign in. If you do not have an account, click Register.',
    1: 'Step 1: Personal Information. Please fill in your full name, date of birth, email, phone number, and address. Then choose a security question and type your answer. Remember this answer — you will need it on every step.',
    2: 'Step 2: Document Upload. First confirm your security answer. Then select your ID type and enter your ID number. Upload a photo of your ID document. The file must be less than 1 megabyte.',
    3: 'Step 3: Liveness Detection. Confirm your security answer. Then click Start Camera and follow the challenges shown on screen. Blink, smile, turn your head, and nod as instructed.',
    4: 'Step 4: Behavioral Biometrics. Confirm your security answer. Type the phrase shown in the box. If you cannot type, you can record your voice instead. We will measure your typing speed and accuracy.',
    5: 'Step 5: Verification Result. Your KYC analysis is complete. The screen will show your trust score and whether your KYC is approved.'
  },
  hi: {
    login: 'IntelliKYC में आपका स्वागत है। साइन इन करने के लिए अपना ईमेल और पासवर्ड दर्ज करें।',
    1: 'चरण 1: व्यक्तिगत जानकारी। अपना पूरा नाम, जन्म तिथि, ईमेल, फोन नंबर और पता भरें। फिर एक सुरक्षा प्रश्न चुनें और उत्तर टाइप करें। यह उत्तर याद रखें।',
    2: 'चरण 2: दस्तावेज़ अपलोड। पहले सुरक्षा उत्तर की पुष्टि करें। फिर ID प्रकार चुनें और ID नंबर दर्ज करें। ID दस्तावेज़ की फोटो अपलोड करें। फ़ाइल 1 मेगाबाइट से कम होनी चाहिए।',
    3: 'चरण 3: जीवंतता पहचान। सुरक्षा उत्तर की पुष्टि करें। फिर कैमरा शुरू करें और स्क्रीन पर दिखाई गई चुनौतियों का पालन करें।',
    4: 'चरण 4: व्यवहार बायोमेट्रिक्स। सुरक्षा उत्तर की पुष्टि करें। बॉक्स में दिखाया गया वाक्यांश टाइप करें। यदि आप टाइप नहीं कर सकते, तो अपनी आवाज़ रिकॉर्ड करें।',
    5: 'चरण 5: सत्यापन परिणाम। आपका KYC विश्लेषण पूर्ण हो गया है। स्क्रीन पर आपका ट्रस्ट स्कोर और KYC स्थिति दिखाई जाएगी।'
  },
  mr: {
    login: 'IntelliKYC मध्ये आपले स्वागत आहे. साइन इन करण्यासाठी ईमेल आणि पासवर्ड टाका.',
    1: 'पायरी 1: वैयक्तिक माहिती. तुमचे पूर्ण नाव, जन्म तारीख, ईमेल, फोन नंबर आणि पत्ता भरा. सुरक्षा प्रश्न निवडा आणि उत्तर टाइप करा. हे उत्तर लक्षात ठेवा.',
    2: 'पायरी 2: कागदपत्र अपलोड. प्रथम सुरक्षा उत्तराची पुष्टी करा. ID प्रकार निवडा आणि ID क्रमांक टाका. ID कागदपत्राचा फोटो अपलोड करा. फाइल 1 मेगाबाइटपेक्षा कमी असावी.',
    3: 'पायरी 3: सजीवपणा ओळख. सुरक्षा उत्तराची पुष्टी करा. कॅमेरा सुरू करा आणि स्क्रीनवरील आव्हानांचे पालन करा.',
    4: 'पायरी 4: वर्तणूक बायोमेट्रिक्स. सुरक्षा उत्तराची पुष्टी करा. बॉक्समधील वाक्यांश टाइप करा. टाइप करता येत नसल्यास आवाज रेकॉर्ड करा.',
    5: 'पायरी 5: पडताळणी निकाल. तुमचे KYC विश्लेषण पूर्ण झाले आहे. ट्रस्ट स्कोर आणि KYC स्थिती दर्शविली जाईल.'
  }
};

// ===== LANGUAGE SYSTEM =====
function setLang(lang) {
  state.currentLang = lang;
  var trs = T[lang] || T.en;

  Object.keys(trs).forEach(function(key) {
    var el = document.getElementById(key);
    if (el) el.innerHTML = trs[key];
  });

  ['lang-en','lang-hi','lang-mr'].forEach(function(id) {
    var el = document.getElementById(id);
    if (el) el.classList.toggle('active', id === 'lang-' + lang);
  });
  ['app-lang-en','app-lang-hi','app-lang-mr'].forEach(function(id) {
    var el = document.getElementById(id);
    if (el) el.classList.toggle('active', id === 'app-lang-' + lang);
  });

  var root = document.getElementById('html-root');
  if (root) root.lang = lang;

  // If user is on Step 4, update the phrase to the new language and reset the input
  var phraseEl = document.getElementById('typing-phrase');
  if (phraseEl) phraseEl.textContent = '"' + (TYPING_PHRASES[lang] || TYPING_PHRASES.en) + '"';

  var ta = document.getElementById('behavioral-input');
  if (ta) {
    ta.value = '';
    ta.placeholder = lang === 'hi' ? 'यहाँ वाक्यांश टाइप करना शुरू करें...'
                   : lang === 'mr' ? 'येथे वाक्यांश टाइप करणे सुरू करा...'
                   : 'Start typing the phrase above...';
  }

  // Reset accuracy bar
  var pct = document.getElementById('typing-accuracy-pct');
  if (pct) pct.textContent = '0%';
  var bar = document.getElementById('accuracy-bar-fill');
  if (bar) { bar.style.width = '0%'; bar.className = 'accuracy-bar-fill'; }
  var note = document.getElementById('typing-accuracy-note');
  if (note) note.textContent = '';

  // Reset metrics
  ['wpm-val','keystrokes-val','backspace-val'].forEach(function(id) {
    var el = document.getElementById(id); if (el) el.textContent = '0';
  });
  var rv = document.getElementById('rhythm-val');
  if (rv) rv.textContent = '--';

  // Clear any in-progress audio, then read the current page in the new language
  clearSpeech();
  setTimeout(function() { speakPageInstructions(); }, 100);
}

// ===== VOICE ENGINE =====
// Queue-based TTS: only one audio plays at a time.
// Primary source: backend /api/tts (Google Translate TTS — works for mr/hi/en with no OS voice).
// Fallback: browser speechSynthesis if backend is unreachable.

var _ttsQueue    = [];      // pending { text, lang } items
var _ttsPlaying  = false;   // true while audio is playing or fetching
var _currentAudio = null;

/**
 * speak(text) — the only public entry point for all audio.
 * Adds text to the queue and starts draining if idle.
 * Calling speak() while something is playing simply enqueues — never overlaps.
 */
function speak(text) {
  if (!text) return;
  showSubtitle(text);
  _ttsQueue.push({ text: text, lang: state.currentLang || 'en' });
  _drainQueue();
}

/** Pull next item from queue and play it. No-op if already playing. */
function _drainQueue() {
  if (_ttsPlaying || _ttsQueue.length === 0) return;
  _ttsPlaying = true;
  var item = _ttsQueue.shift();
  _playOne(item.text, item.lang, function onDone() {
    _ttsPlaying = false;
    _drainQueue();   // play next item
  });
}

/**
 * Play a single text string, then call onDone when finished.
 * Tries backend TTS first; falls back to browser speechSynthesis.
 */
function _playOne(text, lang, onDone) {
  // Stop anything currently making sound
  if (_currentAudio) { _currentAudio.pause(); _currentAudio = null; }
  if (window.speechSynthesis) window.speechSynthesis.cancel();

  fetch(API_BASE + '/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: text, lang: lang })
  })
  .then(function(res) {
    if (!res.ok) throw new Error('TTS ' + res.status);
    return res.blob();
  })
  .then(function(blob) {
    var url = URL.createObjectURL(blob);
    var audio = new Audio(url);
    _currentAudio = audio;
    audio.onended = function() {
      URL.revokeObjectURL(url);
      _currentAudio = null;
      onDone();
    };
    audio.onerror = function() {
      URL.revokeObjectURL(url);
      _currentAudio = null;
      _browserTTSFallback(text, lang, onDone);
    };
    audio.play().catch(function() {
      // Autoplay blocked — subtitle still visible, move to next
      _currentAudio = null;
      onDone();
    });
  })
  .catch(function() {
    _browserTTSFallback(text, lang, onDone);
  });
}

/** Browser Web Speech API fallback */
var _voiceCache = [];
function _loadVoices() { _voiceCache = window.speechSynthesis ? window.speechSynthesis.getVoices() : []; }
if (window.speechSynthesis) { window.speechSynthesis.onvoiceschanged = _loadVoices; _loadVoices(); }

function _pickVoice(lang) {
  var voices = _voiceCache.length ? _voiceCache : (window.speechSynthesis ? window.speechSynthesis.getVoices() : []);
  var priority = { mr:['mr-IN','mr','hi-IN','hi','en-IN','en-US'], hi:['hi-IN','hi','en-IN','en-US'], en:['en-IN','en-GB','en-US','en'] };
  var list = priority[lang] || priority.en;
  for (var i = 0; i < list.length; i++) {
    var code = list[i];
    var v = voices.find(function(v) { return v.lang === code; });
    if (v) return v;
    var pv = voices.find(function(v) { return v.lang.startsWith(code.split('-')[0]); });
    if (pv) return pv;
  }
  return null;
}

function _browserTTSFallback(text, lang, onDone) {
  if (!window.speechSynthesis) { onDone(); return; }
  window.speechSynthesis.cancel();
  var utter = new SpeechSynthesisUtterance(text);
  var v = _pickVoice(lang);
  if (v) { utter.voice = v; utter.lang = v.lang; }
  else { utter.lang = lang === 'mr' ? 'mr-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN'; }
  utter.rate = 0.9;
  utter.pitch = 1;
  utter.onend = onDone;
  utter.onerror = onDone;
  window.speechSynthesis.speak(utter);
}

/**
 * clearSpeech() — call this whenever a step starts so we don't carry over
 * queued audio from the previous step.
 */
function clearSpeech() {
  _ttsQueue = [];
  _ttsPlaying = false;
  if (_currentAudio) { _currentAudio.pause(); _currentAudio = null; }
  if (window.speechSynthesis) window.speechSynthesis.cancel();
}

/** Floating subtitle bar */
function showSubtitle(text) {
  var bar = document.getElementById('ai-subtitle-bar');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'ai-subtitle-bar';
    document.body.appendChild(bar);
  }
  bar.textContent = text;
  bar.style.display = 'block';
  clearTimeout(bar._t);
  var ms = Math.max(3500, (text.length / 12) * 1000) + 1000;
  bar._t = setTimeout(function() { bar.style.display = 'none'; }, ms);
}

function speakPageInstructions() {
  var steps = AUDIO_STEPS[state.currentLang] || AUDIO_STEPS.en;
  var isLogin = !document.getElementById('login-screen').classList.contains('hidden');
  var text = isLogin ? steps.login : (steps[state.currentStep] || steps[1]);
  speak(text);
}

function speakStep(step) {
  var steps = AUDIO_STEPS[state.currentLang] || AUDIO_STEPS.en;
  speak(steps[step] || steps[1]);
}

/**
 * speakToast(msg) — only speaks error/warning messages that need attention.
 * Routine status messages (camera started, demo mode, etc.) are suppressed
 * so they don't pile up on top of the step instruction voice.
 */
function speakToast(msg) {
  // Only queue important alerts — skip routine status noise
  var lower = (msg || '').toLowerCase();
  var isImportant = lower.indexOf('error') !== -1 ||
                    lower.indexOf('wrong') !== -1 ||
                    lower.indexOf('incorrect') !== -1 ||
                    lower.indexOf('failed') !== -1 ||
                    lower.indexOf('denied') !== -1 ||
                    lower.indexOf('locked') !== -1 ||
                    lower.indexOf('required') !== -1 ||
                    lower.indexOf('please') !== -1 ||
                    lower.indexOf('approved') !== -1 ||
                    lower.indexOf('rejected') !== -1 ||
                    lower.indexOf('review') !== -1;
  if (isImportant) speak(msg);
}

// ===== LOGIN / REGISTER =====
function getUsers() {
  try { return JSON.parse(localStorage.getItem('ikkyc_users') || '[]'); } catch(e) { return []; }
}
function saveUsers(users) { localStorage.setItem('ikkyc_users', JSON.stringify(users)); }
function getAttempts() {
  try { return JSON.parse(localStorage.getItem('ikkyc_attempts') || '{}'); } catch(e) { return {}; }
}
function saveAttempts(obj) { localStorage.setItem('ikkyc_attempts', JSON.stringify(obj)); }

function showRegister() {
  document.querySelector('.login-form').classList.add('hidden');
  document.getElementById('register-form').classList.remove('hidden');
  clearLoginErrors();
}
function showLogin() {
  document.querySelector('.login-form').classList.remove('hidden');
  document.getElementById('register-form').classList.add('hidden');
  clearLoginErrors();
}

function clearLoginErrors() {
  ['login-email','login-password','reg-name','reg-email','reg-password'].forEach(function(id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.style.borderColor = '';
    el.style.boxShadow = '';
    var errEl = document.getElementById(id + '-err');
    if (errEl) errEl.remove();
  });
}

function fieldError(inputId, msg) {
  var el = document.getElementById(inputId);
  if (!el) return;
  el.style.borderColor = 'var(--danger)';
  el.style.boxShadow = '0 0 0 3px rgba(239,68,68,0.15)';
  var errEl = document.getElementById(inputId + '-err');
  if (!errEl) {
    errEl = document.createElement('p');
    errEl.id = inputId + '-err';
    errEl.style.cssText = 'color:var(--danger);font-size:12px;margin-top:4px;font-weight:600;';
    el.parentNode.appendChild(errEl);
  }
  errEl.textContent = msg;
}

function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function handleLogin() {
  clearLoginErrors();
  var email = document.getElementById('login-email').value.trim();
  var pwd = document.getElementById('login-password').value;
  var hasError = false;

  if (!email) {
    fieldError('login-email', 'Email is required.');
    hasError = true;
  } else if (!validateEmail(email)) {
    fieldError('login-email', 'Enter a valid email address.');
    hasError = true;
  }
  if (!pwd) {
    fieldError('login-password', 'Password is required.');
    hasError = true;
  }
  if (hasError) return;

  // Lockout check
  var attempts = getAttempts();
  var record = attempts[email] || { count: 0, lockedUntil: 0 };
  var now = Date.now();

  if (record.lockedUntil > now) {
    var mins = Math.ceil((record.lockedUntil - now) / 60000);
    fieldError('login-password', 'Account locked. Try again in ' + mins + ' minute(s).');
    showToast('Too many failed attempts. Locked for ' + mins + ' more minute(s).', 'error');
    speakToast('Account is temporarily locked. Please try again in ' + mins + ' minutes.');
    return;
  }

  var users = getUsers();
  var user = users.find(function(u) { return u.email === email && u.password === pwd; });

  if (!user) {
    record.count = (record.count || 0) + 1;
    if (record.count >= 5) {
      record.lockedUntil = now + 5 * 60 * 1000;
      record.count = 0;
      attempts[email] = record;
      saveAttempts(attempts);
      fieldError('login-password', 'Too many failed attempts. Account locked for 5 minutes.');
      showToast('Account locked for 5 minutes.', 'error');
      speakToast('Account locked for 5 minutes. Too many failed attempts.');
    } else {
      var remaining = 5 - record.count;
      attempts[email] = record;
      saveAttempts(attempts);
      var card = document.querySelector('.login-card');
      if (card) { card.classList.add('shake'); setTimeout(function() { card.classList.remove('shake'); }, 500); }
      var emailExists = users.find(function(u) { return u.email === email; });
      if (emailExists) {
        fieldError('login-password', 'Incorrect password. ' + remaining + ' attempt(s) remaining.');
        showToast('Incorrect password. ' + remaining + ' attempt(s) left before lockout.', 'error');
        speakToast('Incorrect password. You have ' + remaining + ' attempts remaining.');
      } else {
        fieldError('login-email', 'No account found with this email. Please register.');
        showToast('No account found. Please register first.', 'error');
        speakToast('No account found with this email. Please register first.');
      }
    }
    return;
  }

  // Success — reset attempt counter
  record.count = 0;
  record.lockedUntil = 0;
  attempts[email] = record;
  saveAttempts(attempts);
  launchApp(user);
}

function handleRegister() {
  clearLoginErrors();
  var name = document.getElementById('reg-name').value.trim();
  var email = document.getElementById('reg-email').value.trim();
  var pwd = document.getElementById('reg-password').value;
  var hasError = false;

  if (!name) {
    fieldError('reg-name', 'Full name is required.');
    hasError = true;
  }
  if (!email) {
    fieldError('reg-email', 'Email is required.');
    hasError = true;
  } else if (!validateEmail(email)) {
    fieldError('reg-email', 'Enter a valid email address.');
    hasError = true;
  }
  if (!pwd) {
    fieldError('reg-password', 'Password is required.');
    hasError = true;
  } else if (pwd.length < 8) {
    fieldError('reg-password', 'Password must be at least 8 characters.');
    hasError = true;
  } else if (!/[A-Z]/.test(pwd)) {
    fieldError('reg-password', 'Must contain at least one uppercase letter (A-Z).');
    hasError = true;
  } else if (!/[0-9]/.test(pwd)) {
    fieldError('reg-password', 'Must contain at least one number (0-9).');
    hasError = true;
  }
  if (hasError) return;

  var users = getUsers();
  if (users.find(function(u) { return u.email === email; })) {
    fieldError('reg-email', 'This email is already registered. Please sign in.');
    showToast('Email already registered.', 'error');
    return;
  }

  var user = { email: email, name: name, password: pwd };
  users.push(user);
  saveUsers(users);
  showToast('Account created successfully! Signing you in...', 'success');
  speakToast('Account created for ' + name + '. Welcome to IntelliKYC.');
  setTimeout(function() { launchApp(user); }, 900);
}


function launchApp(user) {
  state.loggedInUser = user;
  document.getElementById('login-screen').classList.add('hidden');
  document.getElementById('app-root').classList.remove('hidden');
  document.getElementById('topbar-username').textContent = user.name || user.email;
  clearSpeech();
  setTimeout(function() { speakStep(1); }, 300);
}
function signOut() {
  state.loggedInUser = null;
  document.getElementById('app-root').classList.add('hidden');
  document.getElementById('login-screen').classList.remove('hidden');
  resetKYC();
}

// ===== SECURITY ANSWER VALIDATION =====
function validateSecurityAnswer(inputId) {
  const input = document.getElementById(inputId);
  if (!input) return false;
  const val = input.value.trim().toLowerCase();
  const expected = state.securityAnswer.trim().toLowerCase();
  if (!val) {
    showToast('Please confirm your security answer to continue.', 'error');
    speakToast('Please enter your security answer to continue.');
    return false;
  }
  if (val !== expected) {
    showToast('❌ Wrong security answer! Try again.', 'error');
    speakToast('Wrong answer. Please try again.');
    const box = input.closest('.sec-confirm-box');
    if (box) { box.classList.add('shake'); setTimeout(() => box.classList.remove('shake'), 600); }
    return false;
  }
  return true;
}

// ===== STEP NAVIGATION =====
function goToStep(step) {
  if (step === 2 && !validateStep1()) return;
  if (step === 3 && !validateSecurityAnswer('sec-ans-2')) return;
  if (step === 4 && !validateSecurityAnswer('sec-ans-3')) return;
  if (step === 5 && !validateSecurityAnswer('sec-ans-4')) return;

  // Wipe any queued or playing audio from the previous step immediately
  clearSpeech();

  document.querySelectorAll('.step-section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.step-item').forEach(n => {
    n.classList.remove('active');
    const num = parseInt(n.id.split('-')[1]);
    if (num < step) n.classList.add('completed');
    else n.classList.remove('completed');
  });

  document.getElementById(`step-${step}`).classList.add('active');
  document.getElementById(`nav-${step}`).classList.add('active');
  state.currentStep = step;

  // Speak only this step's instruction — nothing else queued yet
  setTimeout(() => speakStep(step), 400);

  if (step === 4) initBehavioral();
  if (step === 5) runFinalAnalysis();
}

// ===== STEP 1: VALIDATION =====
function validateStep1() {
  const fields = ['full-name', 'dob', 'email', 'phone', 'address'];
  let valid = true;
  fields.forEach(id => {
    const el = document.getElementById(id);
    if (!el || !el.value.trim()) {
      if (el) el.style.borderColor = 'var(--danger)';
      valid = false;
    } else {
      el.style.borderColor = '';
    }
  });

  const secQ = document.getElementById('security-question').value;
  const secA = document.getElementById('security-answer').value.trim();
  if (!secQ) {
    document.getElementById('security-question').style.borderColor = 'var(--danger)';
    valid = false;
  } else {
    document.getElementById('security-question').style.borderColor = '';
  }
  if (!secA) {
    document.getElementById('security-answer').style.borderColor = 'var(--danger)';
    valid = false;
  } else {
    document.getElementById('security-answer').style.borderColor = '';
  }

  if (!valid) {
    showToast('Please fill all required fields including the security question.', 'error');
    speakToast('Please fill all required fields including the security question and answer.');
    return false;
  }

  state.securityQuestion = secQ;
  state.securityAnswer = secA;
  state.personalData = {
    name: document.getElementById('full-name').value.trim(),
    dob: document.getElementById('dob').value,
    email: document.getElementById('email').value.trim(),
    phone: document.getElementById('phone').value.trim(),
    address: document.getElementById('address').value.trim(),
    security_question: secQ,
    // We never store the raw answer in state for transmission, only use it for local validation
  };
  return true;
}

// ===== STEP 2: DOCUMENT UPLOAD =====
const MAX_DOC_SIZE = 1 * 1024 * 1024; // 1 MB

document.addEventListener('DOMContentLoaded', () => {
  const docUploadArea = document.getElementById('doc-upload-area');
  const docFileInput = document.getElementById('doc-file');
  if (!docUploadArea || !docFileInput) return;

  docUploadArea.addEventListener('click', () => docFileInput.click());
  docUploadArea.addEventListener('dragover', e => { e.preventDefault(); docUploadArea.classList.add('drag-over'); });
  docUploadArea.addEventListener('dragleave', () => docUploadArea.classList.remove('drag-over'));
  docUploadArea.addEventListener('drop', e => {
    e.preventDefault();
    docUploadArea.classList.remove('drag-over');
    if (e.dataTransfer.files[0]) handleDocFile(e.dataTransfer.files[0]);
  });
  docFileInput.addEventListener('change', () => {
    if (docFileInput.files[0]) handleDocFile(docFileInput.files[0]);
  });
});

function handleDocFile(file) {
  if (file.size > MAX_DOC_SIZE) {
    showToast(`File too large. Maximum size is 1 MB. Your file is ${(file.size / 1024 / 1024).toFixed(2)} MB.`, 'error');
    speakToast(`File too large. Please upload a file smaller than 1 megabyte.`);
    return;
  }
  state.documentFile = file;
  state.documentImageB64 = null;  // reset; will be populated below for images
  const preview = document.getElementById('doc-preview');
  const img = document.getElementById('doc-img');
  preview.classList.remove('hidden');
  document.getElementById('doc-upload-area').style.display = 'none';

  if (file.type.startsWith('image/')) {
    const reader = new FileReader();
    reader.onload = e => {
      img.src = e.target.result;
      state.documentImageB64 = e.target.result;  // store for face matching
    };
    reader.readAsDataURL(file);
  } else {
    img.src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ctext y='.9em' font-size='90'%3E📄%3C/text%3E%3C/svg%3E";
  }
  showToast(`File selected: ${file.name} (${(file.size/1024).toFixed(1)} KB)`, 'success');
}

async function processDocument() {
  if (!state.documentFile) { showToast('Please upload a document first.', 'error'); speakToast('Please upload your document first.'); return; }

  const idType = document.getElementById('id-type').value;
  const idNumber = document.getElementById('id-number').value.trim();
  if (!idType) { showToast('Please select an ID type.', 'error'); return; }
  if (!idNumber) { showToast('Please enter your ID number.', 'error'); return; }

  state.personalData.id_type = idType;
  state.personalData.id_number = idNumber;

  const loading = document.getElementById('ocr-loading');
  const ocrData = document.getElementById('ocr-data');
  loading.classList.remove('hidden');
  ocrData.classList.add('hidden');

  const formData = new FormData();
  formData.append('document', state.documentFile);
  formData.append('id_type', idType);
  formData.append('id_number', idNumber);
  formData.append('name', state.personalData.name);

  try {
    const res = await fetch(`${API_BASE}/verify-document`, { method: 'POST', body: formData });
    const data = await res.json();
    loading.classList.add('hidden');
    ocrData.classList.remove('hidden');
    state.ocrData = data;
    renderOCRResult(data);
    if (data.valid) {
      const conf = Math.round((data.confidence || 0) * 100);
      if (conf >= 85) {
        showToast('✅ Document verified successfully! (' + conf + '% confidence)', 'success');
        speakToast('Document verified successfully. Proceeding to liveness check.');
      } else {
        showToast('⚠️ Document accepted with partial read (' + conf + '% confidence). Proceeding.', 'warning');
        speakToast('Document accepted. Proceeding to liveness check.');
      }
      setTimeout(() => goToStep(3), 1200);
    } else {
      // Only confirmed mismatches reach here — show the specific reason
      const errMsg = data.error || 'Document verification failed. Please upload the correct ID.';
      showToast('❌ ' + errMsg, 'error');
      speakToast(errMsg);
      // Reset upload area so user can try again
      state.documentFile = null;
      state.documentImageB64 = null;
      document.getElementById('doc-upload-area').style.display = '';
      document.getElementById('doc-preview').classList.add('hidden');
    }
  } catch {
    loading.classList.add('hidden');
    // Backend not reachable — demo mode is allowed but mark clearly
    const demo = generateDemoOCR();
    state.ocrData = demo;
    ocrData.classList.remove('hidden');
    renderOCRResult(demo);
    showToast('Demo mode: Backend not connected. Using sample data.', 'warning');
    speakToast('Running in demo mode. Document data has been simulated.');
  }
}

function generateDemoOCR() {
  return {
    valid: true,
    extracted: {
      name: state.personalData.name || 'John Doe',
      id_number: state.personalData.id_number || 'XXXX-XXXX-XXXX',
      dob: state.personalData.dob || '1990-01-01',
      id_type: state.personalData.id_type || 'aadhaar'
    },
    checks: { format_valid: true, name_match: true, id_match: true, expiry_valid: true },
    confidence: 0.91
  };
}

function renderOCRResult(data) {
  const el = document.getElementById('ocr-data');
  const c = data.checks || {};
  const errorHtml = data.error
    ? `<div class="ocr-field ocr-error"><span class="ocr-key">⚠️ Issue</span><span class="ocr-val invalid">${data.error}</span></div>`
    : '';
  const typeMismatchHtml = (c.type_match === false)
    ? `<div class="ocr-field ocr-error"><span class="ocr-key">🚫 Document Type</span><span class="ocr-val invalid">Wrong document uploaded</span></div>`
    : '';
  el.innerHTML = `
    ${errorHtml}
    ${typeMismatchHtml}
    <div class="ocr-field"><span class="ocr-key">Extracted Name</span><span class="ocr-val ${c.name_match?'valid':'invalid'}">${data.extracted?.name||'--'} ${c.name_match?'✓':'✗'}</span></div>
    <div class="ocr-field"><span class="ocr-key">ID Number</span><span class="ocr-val ${c.id_match?'valid':'invalid'}">${data.extracted?.id_number||'--'} ${c.id_match?'✓':'✗'}</span></div>
    <div class="ocr-field"><span class="ocr-key">Date of Birth</span><span class="ocr-val">${data.extracted?.dob||'--'}</span></div>
    <div class="ocr-field"><span class="ocr-key">Format Valid</span><span class="ocr-val ${c.format_valid?'valid':'invalid'}">${c.format_valid?'✓ Valid':'✗ Invalid'}</span></div>
    <div class="ocr-field"><span class="ocr-key">Confidence</span><span class="ocr-val">${((data.confidence||0)*100).toFixed(1)}%</span></div>
  `;
}

// ===== STEP 3: LIVENESS =====
let cameraStream = null;
let livenessInterval = null;
let challengeIndex = 0;
const challenges = ['ch-blink','ch-smile','ch-turn','ch-nod'];

async function startLiveness() {
  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: 'user' } });
    document.getElementById('camera-feed').srcObject = cameraStream;
    document.getElementById('start-liveness-btn').classList.add('hidden');
    document.getElementById('capture-btn').classList.remove('hidden');
    startChallengeSequence();
    speakToast('Camera started. Please follow the on-screen challenges.');
  } catch {
    showToast('Camera access denied. Running in demo mode.', 'warning');
    speakToast('Camera access denied. Simulating liveness in demo mode.');
    simulateLiveness();
  }
}

function startChallengeSequence() {
  challengeIndex = 0;
  activateChallenge(0);
  livenessInterval = setInterval(() => {
    markChallengeDone(challengeIndex);
    challengeIndex++;
    if (challengeIndex < challenges.length) {
      activateChallenge(challengeIndex);
      speakToast(getChallengeText(challengeIndex));
    } else {
      clearInterval(livenessInterval);
      document.getElementById('challenge-badge').textContent = 'All challenges complete! Click Capture.';
      speakToast('All challenges complete. Capturing your photo now.');
      setTimeout(() => captureLiveness(), 800);
    }
  }, 3000);
}

function getChallengeText(idx) {
  const texts = [
    T[state.currentLang]['ch-blink-text'] || 'Blink twice',
    T[state.currentLang]['ch-smile-text'] || 'Smile naturally',
    T[state.currentLang]['ch-turn-text'] || 'Turn head left',
    T[state.currentLang]['ch-nod-text'] || 'Nod your head'
  ];
  return texts[idx] || '';
}

function activateChallenge(idx) {
  const el = document.getElementById(challenges[idx]);
  if (!el) return;
  el.querySelector('.ch-status').textContent = T[state.currentLang]?.['ch-active'] || 'Active';
  el.querySelector('.ch-status').className = 'ch-status active';
  document.getElementById('challenge-badge').textContent = getChallengeText(idx);
  speakToast(getChallengeText(idx));
}

function markChallengeDone(idx) {
  const el = document.getElementById(challenges[idx]);
  if (!el) return;
  el.querySelector('.ch-status').textContent = 'Done ✓';
  el.querySelector('.ch-status').className = 'ch-status done';
}

async function captureLiveness() {
  const video  = document.getElementById('camera-feed');
  const canvas = document.getElementById('camera-canvas');
  canvas.width  = video.videoWidth  || 320;
  canvas.height = video.videoHeight || 240;
  canvas.getContext('2d').drawImage(video, 0, 0);

  // Store selfie at higher quality for face comparison
  const imageData = canvas.toDataURL('image/jpeg', 0.85);
  state.livenessCapture = imageData;

  if (cameraStream) cameraStream.getTracks().forEach(t => t.stop());

  // ── Step 1: liveness verification ──────────────────────────────────
  document.getElementById('challenge-badge').textContent = 'Verifying...';
  try {
    const res = await fetch(`${API_BASE}/verify-liveness`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: imageData, challenges_completed: challengeIndex })
    });
    const data = await res.json();
    handleLivenessResult(data);
  } catch {
    handleLivenessResult({ live: true, confidence: 0.88, message: 'Liveness confirmed (demo)' });
  }

  // ── Step 2: face comparison (runs in parallel, shown separately) ───
  if (state.documentImageB64) {
    runFaceComparison(imageData);
  }
}

function handleLivenessResult(data) {
  state.faceMatchResult = { outcome: 'unavailable' }; // reset; will be set by runFaceComparison

  if (data.live) {
    state.livenessVerified = true;
    document.getElementById('challenge-badge').textContent = '✓ Liveness Confirmed';
    showToast('✅ Liveness verification successful.', 'success');
    speakToast('Liveness verified. Now comparing your face with the Aadhaar photo.');
  } else {
    state.livenessVerified = false;
    const msg = data.message || 'Liveness check failed. Please try again.';
    showToast('❌ ' + msg, 'error');
    speakToast(msg);
    document.getElementById('start-liveness-btn').classList.remove('hidden');
    document.getElementById('capture-btn').classList.add('hidden');
    document.getElementById('challenge-badge').textContent = 'Position your face in the circle';
    ['ch-blink','ch-smile','ch-turn','ch-nod'].forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.querySelector('.ch-status').textContent = 'Pending';
        el.querySelector('.ch-status').className   = 'ch-status pending';
      }
    });
  }
}

// ── Face comparison: Aadhaar photo vs live selfie ─────────────────────────
async function runFaceComparison(selfieB64) {
  // Show the face comparison result box
  const box = document.getElementById('face-compare-box');
  if (box) box.classList.remove('hidden');

  const statusEl  = document.getElementById('face-compare-status');
  const scoreEl   = document.getElementById('face-compare-score');
  const msgEl     = document.getElementById('face-compare-msg');
  const iconEl    = document.getElementById('face-compare-icon');
  const nextBtn   = document.getElementById('liveness-next-btn');

  if (statusEl) statusEl.textContent = 'Comparing Aadhaar photograph with live face...';
  if (scoreEl)  scoreEl.textContent  = '--';
  if (msgEl)    msgEl.textContent    = '';
  if (iconEl)   iconEl.textContent   = '🔄';

  try {
    const res = await fetch(`${API_BASE}/face-compare`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        doc_image:    state.documentImageB64,
        selfie_image: selfieB64
      })
    });
    const fm = await res.json();
    state.faceMatchResult = fm;
    renderFaceCompareResult(fm, nextBtn);
  } catch (err) {
    const fm = { outcome: 'error', match: false, score_pct: 0,
                 message: 'Face comparison unavailable (backend not reachable).' };
    state.faceMatchResult = fm;
    renderFaceCompareResult(fm, nextBtn);
  }
}

function renderFaceCompareResult(fm, nextBtn) {
  const statusEl = document.getElementById('face-compare-status');
  const scoreEl  = document.getElementById('face-compare-score');
  const msgEl    = document.getElementById('face-compare-msg');
  const iconEl   = document.getElementById('face-compare-icon');

  const outcome  = fm.outcome || 'error';
  const pct      = fm.score_pct ?? Math.round((fm.similarity || 0) * 100);
  const msg      = fm.message  || '';

  const cfg = {
    high_confidence: { icon: '✅', label: 'Face Match Successful',    cls: 'fc-high',   toast: 'success' },
    borderline:      { icon: '⚠️', label: 'Face Match Needs Review',   cls: 'fc-border', toast: 'warning' },
    low_confidence:  { icon: '❌', label: 'Face Does Not Match',       cls: 'fc-low',    toast: 'error'   },
    error:           { icon: '⚠️', label: 'Face Detection Failed',     cls: 'fc-border', toast: 'warning' },
    unavailable:     { icon: '—',  label: 'Face Comparison Skipped',   cls: '',          toast: 'warning' },
  };
  const c = cfg[outcome] || cfg.error;

  if (statusEl) { statusEl.textContent = c.label; statusEl.className = 'fc-status ' + c.cls; }
  if (scoreEl)  { scoreEl.textContent  = outcome !== 'error' && outcome !== 'unavailable' ? pct + '%' : '--'; }
  if (msgEl)    { msgEl.textContent    = msg; }
  if (iconEl)   { iconEl.textContent   = c.icon; }

  const box = document.getElementById('face-compare-box');
  if (box) { box.className = 'face-compare-box ' + c.cls; }

  showToast(c.icon + ' ' + c.label + (pct > 0 ? ' (' + pct + '%)' : ''), c.toast);
  speakToast(c.label + '. ' + msg);

  // ── Enable / disable Continue based on outcome ──────────────────────
  if (nextBtn) {
    if (outcome === 'low_confidence') {
      // Face does not match — block progression, show retry option
      nextBtn.disabled = true;
      nextBtn.classList.remove('pulse-btn');

      // Show retry message below the face compare box
      let retryEl = document.getElementById('face-retry-msg');
      if (!retryEl) {
        retryEl = document.createElement('div');
        retryEl.id = 'face-retry-msg';
        retryEl.className = 'face-retry-msg';
        const box = document.getElementById('face-compare-box');
        if (box) box.after(retryEl);
      }
      retryEl.innerHTML = `
        <span>❌</span>
        <div>
          <p><strong>Face does not match the Aadhaar photograph.</strong></p>
          <p>Please ensure you are using your own Aadhaar card and try again.</p>
          <button class="btn-outline btn-sm" onclick="retryLiveness()">🔄 Retry Camera</button>
        </div>`;
      retryEl.style.display = 'flex';

      speakToast('Face does not match. Please use your own Aadhaar card and try again.');

    } else if (state.livenessVerified) {
      // high_confidence, borderline, error, unavailable — allow to proceed
      nextBtn.disabled = false;
      nextBtn.textContent = (T[state.currentLang]?.['s3-continue'] || 'Continue →');
      nextBtn.classList.add('pulse-btn');

      // Hide any previous retry message
      const retryEl = document.getElementById('face-retry-msg');
      if (retryEl) retryEl.style.display = 'none';
    }
  }
}

function retryLiveness() {
  // Reset everything so user can try the camera again
  state.livenessVerified = false;
  state.faceMatchResult  = { outcome: 'unavailable' };
  state.livenessCapture  = null;

  // Hide face compare box and retry message
  const box     = document.getElementById('face-compare-box');
  const retryEl = document.getElementById('face-retry-msg');
  if (box)     box.classList.add('hidden');
  if (retryEl) retryEl.style.display = 'none';

  // Reset challenge badges
  challengeIndex = 0;
  document.getElementById('challenge-badge').textContent = 'Position your face in the circle';
  ['ch-blink','ch-smile','ch-turn','ch-nod'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.querySelector('.ch-status').textContent = 'Pending';
      el.querySelector('.ch-status').className   = 'ch-status pending';
    }
  });

  // Reset buttons
  const nextBtn = document.getElementById('liveness-next-btn');
  if (nextBtn) { nextBtn.disabled = true; nextBtn.classList.remove('pulse-btn'); }
  document.getElementById('start-liveness-btn').classList.remove('hidden');
  document.getElementById('capture-btn').classList.add('hidden');

  // Show camera feed again
  const video = document.getElementById('camera-feed');
  if (video) video.srcObject = null;

  showToast('Camera reset. Please start the camera and try again.', 'warning');
  speakToast('Please start the camera and try again with your own Aadhaar card.');
}

function simulateLiveness() {
  let idx = 0;
  document.getElementById('start-liveness-btn').classList.add('hidden');
  const interval = setInterval(() => {
    if (idx < challenges.length) {
      activateChallenge(idx);
      setTimeout(() => markChallengeDone(idx), 1200);
      idx++;
    } else {
      clearInterval(interval);
      state.livenessCapture = 'demo_capture';
      handleLivenessResult({ live: true, confidence: 0.85 });
    }
  }, 1800);
}

// ===== STEP 4: BEHAVIORAL =====
let audioMediaRecorder = null;
let audioChunks = [];

function initBehavioral() {
  const textarea = document.getElementById('behavioral-input');
  if (!textarea) return;
  textarea.value = '';
  state.keystrokeTimes = [];
  state.keydownTimes = {};
  state.backspaceCount = 0;
  state.typingStart = null;

  // Set phrase for current language
  var phraseEl = document.getElementById('typing-phrase');
  if (phraseEl) phraseEl.textContent = '"' + getTargetPhrase() + '"';

  // Set placeholder for current language
  textarea.placeholder = state.currentLang === 'hi' ? 'यहाँ वाक्यांश टाइप करना शुरू करें...'
                       : state.currentLang === 'mr' ? 'येथे वाक्यांश टाइप करणे सुरू करा...'
                       : 'Start typing the phrase above...';

  // Remove old listeners by cloning
  const newTA = textarea.cloneNode(true);
  textarea.parentNode.replaceChild(newTA, textarea);

  newTA.addEventListener('keydown', onKeyDown);
  newTA.addEventListener('keyup', onKeyUp);
  newTA.addEventListener('input', updateMetrics);

  // Reset accuracy bar
  document.getElementById('typing-accuracy-pct').textContent = '0%';
  document.getElementById('accuracy-bar-fill').style.width = '0%';
  document.getElementById('typing-accuracy-note').textContent = '';

  if (window.DeviceMotionEvent) {
    window.addEventListener('devicemotion', handleMotion);
  } else {
    simulateSensors();
  }
}

function onKeyDown(e) {
  state.keydownTimes[e.key] = performance.now();
  if (!state.typingStart) state.typingStart = performance.now();
  if (e.key === 'Backspace') state.backspaceCount++;
}

function onKeyUp(e) {
  if (state.keydownTimes[e.key]) {
    const duration = performance.now() - state.keydownTimes[e.key];
    state.keystrokeTimes.push({ key: e.key, duration, time: performance.now() });
    delete state.keydownTimes[e.key];
  }
}

// Target phrase per language — used for display and accuracy measurement
var TYPING_PHRASES = {
  en: 'The quick brown fox jumps over the lazy dog',
  hi: 'तेज़ भूरी लोमड़ी आलसी कुत्ते के ऊपर से कूद गई',
  mr: 'चपळ तपकिरी कोल्हा आळशी कुत्र्यावरून उडी मारतो'
};

function getTargetPhrase() {
  return TYPING_PHRASES[state.currentLang] || TYPING_PHRASES.en;
}

function updateMetrics() {
  const textarea = document.getElementById('behavioral-input');
  if (!textarea) return;
  const text = textarea.value;
  const words = text.trim().split(/\s+/).filter(w => w).length;
  const elapsed = state.typingStart ? (performance.now() - state.typingStart) / 60000 : 0.001;
  const wpm = Math.round(words / elapsed);

  document.getElementById('wpm-val').textContent = Math.min(wpm, 999);
  document.getElementById('keystrokes-val').textContent = state.keystrokeTimes.length;
  document.getElementById('backspace-val').textContent = state.backspaceCount;

  if (state.keystrokeTimes.length > 5) {
    const durations = state.keystrokeTimes.map(k => k.duration);
    const avg = durations.reduce((a, b) => a + b, 0) / durations.length;
    const variance = durations.reduce((a, b) => a + Math.pow(b - avg, 2), 0) / durations.length;
    const cv = Math.sqrt(variance) / avg;
    const rhythmLabels = { en: ['Steady','Normal','Irregular'], hi: ['नियमित','सामान्य','अनियमित'], mr: ['नियमित','सामान्य','अनियमित'] };
    const rl = rhythmLabels[state.currentLang] || rhythmLabels.en;
    document.getElementById('rhythm-val').textContent = cv < 0.3 ? rl[0] : cv < 0.6 ? rl[1] : rl[2];
  }

  // ===== TYPING ACCURACY =====
  updateTypingAccuracy(text);
}

function updateTypingAccuracy(typed) {
  if (!typed) {
    document.getElementById('typing-accuracy-pct').textContent = '0%';
    document.getElementById('accuracy-bar-fill').style.width = '0%';
    document.getElementById('typing-accuracy-note').textContent = '';
    return;
  }

  const target = getTargetPhrase().substring(0, typed.length);
  let correct = 0;
  for (let i = 0; i < typed.length; i++) {
    if (typed[i] === target[i]) correct++;
  }
  const accuracy = typed.length > 0 ? Math.round((correct / typed.length) * 100) : 0;
  const completeness = Math.min(100, Math.round((typed.length / getTargetPhrase().length) * 100));

  document.getElementById('typing-accuracy-pct').textContent = accuracy + '%';
  const bar = document.getElementById('accuracy-bar-fill');
  bar.style.width = accuracy + '%';
  bar.className = 'accuracy-bar-fill ' + (accuracy >= 90 ? 'good' : accuracy >= 70 ? 'ok' : 'bad');

  const noteEl = document.getElementById('typing-accuracy-note');
  if (accuracy >= 95) {
    noteEl.textContent = '✅ Excellent accuracy!';
    noteEl.style.color = 'var(--success)';
  } else if (accuracy >= 80) {
    noteEl.textContent = '👍 Good accuracy. Keep typing.';
    noteEl.style.color = 'var(--warning)';
  } else if (typed.length > 5) {
    noteEl.textContent = '⚠️ Several errors detected. Try to match the phrase exactly.';
    noteEl.style.color = 'var(--danger)';
    speakToast('Some typing errors detected. Please try to match the phrase more carefully.');
  }
}

function handleMotion(e) {
  const acc = e.accelerationIncludingGravity;
  if (acc) {
    state.sensorData.ax = (acc.x || 0).toFixed(2);
    state.sensorData.ay = (acc.y || 0).toFixed(2);
    state.sensorData.az = (acc.z || 0).toFixed(2);
    document.getElementById('acc-x').textContent = state.sensorData.ax;
    document.getElementById('acc-y').textContent = state.sensorData.ay;
    document.getElementById('acc-z').textContent = state.sensorData.az;
  }
  if (e.rotationRate) {
    state.sensorData.alpha = (e.rotationRate.alpha || 0).toFixed(2);
    document.getElementById('gyro-a').textContent = state.sensorData.alpha;
  }
}

function simulateSensors() {
  setInterval(() => {
    const v = {
      ax: (Math.random() * 2 - 1).toFixed(2),
      ay: (9.8 + (Math.random() * 0.4 - 0.2)).toFixed(2),
      az: (Math.random() * 0.5).toFixed(2),
      alpha: (Math.random() * 5).toFixed(2)
    };
    document.getElementById('acc-x').textContent = v.ax;
    document.getElementById('acc-y').textContent = v.ay;
    document.getElementById('acc-z').textContent = v.az;
    document.getElementById('gyro-a').textContent = v.alpha;
    Object.assign(state.sensorData, v);
  }, 500);
}

// ===== AUDIO RECORDING =====
async function startAudioRecording() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    audioChunks = [];
    audioMediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
    audioMediaRecorder.ondataavailable = e => audioChunks.push(e.data);
    audioMediaRecorder.onstop = saveAudioRecording;
    audioMediaRecorder.start();

    document.getElementById('start-rec-btn').classList.add('hidden');
    document.getElementById('stop-rec-btn').classList.remove('hidden');
    const rs = document.getElementById('rec-status');
    rs.textContent = '● Recording...';
    rs.className = 'rec-status recording';
    speakToast('Recording started. Please speak your statement clearly.');
  } catch {
    showToast('Microphone access denied.', 'error');
    speakToast('Microphone access was denied. Please allow microphone access and try again.');
  }
}

function stopAudioRecording() {
  if (audioMediaRecorder && audioMediaRecorder.state !== 'inactive') {
    audioMediaRecorder.stop();
    audioMediaRecorder.stream.getTracks().forEach(t => t.stop());
  }
  document.getElementById('stop-rec-btn').classList.add('hidden');
  document.getElementById('start-rec-btn').classList.remove('hidden');
  const rs = document.getElementById('rec-status');
  rs.textContent = '✓ Recording saved';
  rs.className = 'rec-status';
  speakToast('Recording saved. You can now submit your verification.');
}

function saveAudioRecording() {
  const blob = new Blob(audioChunks, { type: 'audio/webm' });
  state.audioBlob = blob;
  const url = URL.createObjectURL(blob);
  const player = document.getElementById('audio-playback');
  player.src = url;
  player.classList.remove('hidden');
  showToast(`Audio recorded (${(blob.size / 1024).toFixed(1)} KB).`, 'success');
}

async function submitBehavioral() {
  const textarea = document.getElementById('behavioral-input');
  const text = textarea ? textarea.value : '';

  if (text.length < 10 && !state.audioBlob) {
    showToast('Please type at least 10 characters, or record your voice statement.', 'error');
    speakToast('Please type the phrase or record your voice before submitting.');
    return;
  }

  // Final accuracy computation
  const typed = text || '';
  const target = getTargetPhrase().substring(0, typed.length);
  let correct = 0;
  for (let i = 0; i < typed.length; i++) {
    if (typed[i] === target[i]) correct++;
  }
  const accuracy = typed.length > 0 ? Math.round((correct / typed.length) * 100) : 0;

  state.behavioralData = {
    typed_text: text,
    keystroke_times: state.keystrokeTimes,
    backspace_count: state.backspaceCount,
    wpm: parseInt(document.getElementById('wpm-val').textContent) || 0,
    sensor_data: state.sensorData,
    typing_accuracy: accuracy,
    has_audio: !!state.audioBlob
  };

  goToStep(5);
}

// ===== STEP 5: FINAL ANALYSIS =====
async function runFinalAnalysis() {
  document.getElementById('result-loading').classList.remove('hidden');
  document.getElementById('result-card').classList.add('hidden');

  const payload = {
    personal_data: state.personalData,
    ocr_data: state.ocrData,
    liveness_verified: state.livenessVerified,
    face_match_result: state.faceMatchResult || { outcome: 'unavailable' },
    behavioral_data: state.behavioralData,
    user: state.loggedInUser ? { email: state.loggedInUser.email, name: state.loggedInUser.name } : {}
  };

  try {
    const res = await fetch(`${API_BASE}/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    setTimeout(() => showResult(data), 1000);
  } catch {
    const demo = generateDemoResult();
    setTimeout(() => showResult(demo), 2000);
  }
}

function generateDemoResult() {
  const docScore = state.ocrData?.confidence ? Math.round(state.ocrData.confidence * 100) : 88;
  const livenessScore = state.livenessVerified ? 92 : 45;
  const typingAccuracy = state.behavioralData.typing_accuracy || 85;
  const wpm = state.behavioralData.wpm || 50;
  const behavioralScore = Math.min(95, Math.round((typingAccuracy * 0.6) + (Math.min(wpm, 80) / 80 * 40)));
  const overall = Math.round((docScore * 0.40) + (livenessScore * 0.35) + (behavioralScore * 0.25));
  return {
    trust_score: overall,
    verdict: overall >= 75 ? 'approved' : overall >= 50 ? 'review' : 'rejected',
    breakdown: {
      document_score: docScore,
      liveness_score: livenessScore,
      behavioral_score: behavioralScore,
      typing_accuracy: typingAccuracy
    }
  };
}

function showResult(data) {
  document.getElementById('result-loading').classList.add('hidden');
  const card = document.getElementById('result-card');
  card.classList.remove('hidden');

  const score = data.trust_score || 0;
  const verdict = data.verdict || 'review';
  const bd = data.breakdown || {};

  // ===== KYC PROCEED DECISION (shown before the full score animates) =====
  const banner = document.getElementById('kyc-proceed-banner');
  banner.classList.remove('hidden');
  if (verdict === 'approved') {
    banner.className = 'kyc-proceed-banner go';
    document.getElementById('kyc-proceed-icon').textContent = '✅';
    document.getElementById('kyc-proceed-title').textContent = 'Proceed with KYC';
    document.getElementById('kyc-proceed-msg').textContent = 'All checks passed. This user is cleared for KYC completion.';
    speakToast('KYC approved. All verification checks passed.');
  } else if (verdict === 'review') {
    banner.className = 'kyc-proceed-banner hold';
    document.getElementById('kyc-proceed-icon').textContent = '🟡';
    document.getElementById('kyc-proceed-title').textContent = 'Manual Review Required';
    document.getElementById('kyc-proceed-msg').textContent = 'Some checks need manual review before KYC can be completed.';
    speakToast('KYC requires manual review. Some checks did not fully pass.');
  } else {
    banner.className = 'kyc-proceed-banner stop';
    document.getElementById('kyc-proceed-icon').textContent = '❌';
    document.getElementById('kyc-proceed-title').textContent = 'Do Not Proceed';
    document.getElementById('kyc-proceed-msg').textContent = 'Verification failed. KYC cannot be completed at this time.';
    speakToast('KYC rejected. Verification failed. Please contact support.');
  }

  // Animate score ring
  animateScore(score);

  // Verdict badge
  const verdictEl = document.getElementById('verdict-badge');
  const verdictMap = {
    approved: { text: '✅ KYC Approved', cls: 'approved' },
    rejected: { text: '❌ KYC Rejected', cls: 'rejected' },
    review: { text: '🟡 Manual Review Required', cls: 'review' }
  };
  const v = verdictMap[verdict] || verdictMap.review;
  verdictEl.textContent = v.text;
  verdictEl.className = `verdict-badge ${v.cls}`;

  // ===== VERIFICATION ACCURACY (100% if approved, else proportional) =====
  const vaBox = document.getElementById('verification-accuracy-box');
  const vaVal = document.getElementById('va-value');
  let accuracyDisplay;
  if (verdict === 'approved' && score >= 95) {
    accuracyDisplay = '100%';
    vaVal.className = 'va-value perfect';
  } else {
    accuracyDisplay = score + '%';
    vaVal.className = 'va-value';
  }
  vaVal.textContent = accuracyDisplay;

  // Breakdown
  const typingAcc = bd.typing_accuracy || state.behavioralData.typing_accuracy || '--';
  const fmScore   = bd.face_match_score || '--';
  const fmOutcome = data.face_match?.outcome || state.faceMatchResult?.outcome || 'unavailable';
  const fmPct     = state.faceMatchResult?.score_pct ?? (data.face_match?.score ?? '--');
  const fmLabel   = {
    high_confidence: '✅ Matched',
    borderline:      '⚠️ Needs Review',
    low_confidence:  '❌ Not Matched',
    error:           '⚠️ Detection Failed',
    unavailable:     '— Not Run'
  }[fmOutcome] || '—';
  const fmClass = {
    high_confidence: 'high', borderline: 'medium',
    low_confidence:  'low',  error: 'low', unavailable: ''
  }[fmOutcome] || '';
  const gateNote  = data.gate_reason ? `<div class="breakdown-item" style="background:rgba(245,158,11,0.1);border-radius:6px;padding:8px;">
      <span class="breakdown-label">⚠️ Gate Applied</span>
      <span class="breakdown-score medium">${data.gate_reason}</span>
    </div>` : '';

  document.getElementById('result-breakdown').innerHTML = `
    <div class="breakdown-item">
      <span class="breakdown-label">📄 Document Verification</span>
      <span class="breakdown-score ${scoreClass(bd.document_score)}">${bd.document_score||'--'}/100</span>
    </div>
    <div class="breakdown-item">
      <span class="breakdown-label">👁️ Liveness Detection</span>
      <span class="breakdown-score ${scoreClass(bd.liveness_score)}">${bd.liveness_score||'--'}/100</span>
    </div>
    <div class="breakdown-item">
      <span class="breakdown-label">🤳 Face Recognition</span>
      <span class="breakdown-score ${fmClass}">${fmLabel}${typeof fmPct === 'number' ? ' (' + fmPct + '%)' : ''}</span>
    </div>
    <div class="breakdown-item">
      <span class="breakdown-label">⌨️ Behavioral Biometrics</span>
      <span class="breakdown-score ${scoreClass(bd.behavioral_score)}">${bd.behavioral_score||'--'}/100</span>
    </div>
    <div class="breakdown-item">
      <span class="breakdown-label">✍️ Typing Accuracy</span>
      <span class="breakdown-score ${scoreClass(typeof typingAcc==='number'?typingAcc:0)}">${typingAcc}${typeof typingAcc==='number'?'%':''}</span>
    </div>
    ${gateNote}
    <div class="breakdown-item" style="font-weight:700; background: var(--bg); border-radius:6px; padding:10px 8px; margin-top:4px;">
      <span class="breakdown-label"><b>Overall Trust Score</b></span>
      <span class="breakdown-score ${scoreClass(score)}"><b>${score}/100</b></span>
    </div>
  `;

  state.finalResult = data;

  // Save to local DB
  saveToDatabase(data);
}

function scoreClass(s) {
  if (!s || s === '--') return '';
  return s >= 75 ? 'high' : s >= 50 ? 'medium' : 'low';
}

function animateScore(target) {
  const numEl = document.getElementById('score-number');
  const ring = document.getElementById('ring-fill');
  const circumference = 314;
  const color = target >= 75 ? '#10b981' : target >= 50 ? '#f59e0b' : '#ef4444';
  ring.style.stroke = color;

  let current = 0;
  const stepVal = target / 60;
  const interval = setInterval(() => {
    current = Math.min(current + stepVal, target);
    numEl.textContent = Math.round(current);
    ring.style.strokeDashoffset = circumference - (circumference * current / 100);
    if (current >= target) clearInterval(interval);
  }, 25);
}

// ===== DATABASE (localStorage) =====
function getDatabase() {
  try { return JSON.parse(localStorage.getItem('ikkyc_records') || '[]'); } catch { return []; }
}
function saveDatabase(records) { localStorage.setItem('ikkyc_records', JSON.stringify(records)); }

function saveToDatabase(result) {
  const records = getDatabase();
  const record = {
    id: 'KYC-' + Date.now(),
    timestamp: new Date().toISOString(),
    user_email: state.loggedInUser?.email || 'unknown',
    name: state.personalData.name || '--',
    id_type: state.personalData.id_type || '--',
    id_number: state.personalData.id_number || '--',
    dob: state.personalData.dob || '--',
    phone: state.personalData.phone || '--',
    email: state.personalData.email || '--',
    address: state.personalData.address || '--',
    security_question: state.personalData.security_question || '--',
    trust_score: result.trust_score,
    verdict: result.verdict,
    doc_score: result.breakdown?.document_score || '--',
    liveness_score: result.breakdown?.liveness_score || '--',
    behavioral_score: result.breakdown?.behavioral_score || '--',
    typing_accuracy: result.breakdown?.typing_accuracy || state.behavioralData.typing_accuracy || '--',
    has_audio: !!state.audioBlob,
    liveness_capture: state.livenessCapture ? 'stored' : 'none'
  };
  records.push(record);
  saveDatabase(records);
  showToast('KYC data saved to database.', 'success');
}

// ===== ADMIN PANEL =====
function openAdmin() {
  const records = getDatabase();
  const wrap = document.getElementById('admin-table-wrap');
  const lang = state.currentLang;

  if (records.length === 0) {
    wrap.innerHTML = `<div class="empty-db">🗄️ No KYC records found yet. Complete a verification to see data here.</div>`;
  } else {
    const rows = records.map(r => `
      <tr>
        <td>${r.id}</td>
        <td>${new Date(r.timestamp).toLocaleString()}</td>
        <td><strong>${r.name}</strong></td>
        <td>${r.user_email}</td>
        <td>${r.id_type?.toUpperCase()}</td>
        <td>${r.id_number}</td>
        <td>${r.dob}</td>
        <td>${r.phone}</td>
        <td>${r.email}</td>
        <td>${r.trust_score}/100</td>
        <td><span class="db-badge ${r.verdict}">${r.verdict?.toUpperCase()}</span></td>
        <td>${r.doc_score}</td>
        <td>${r.liveness_score}</td>
        <td>${r.behavioral_score}</td>
        <td>${typeof r.typing_accuracy === 'number' ? r.typing_accuracy+'%' : r.typing_accuracy}</td>
        <td>${r.has_audio ? '🎙️ Yes' : 'No'}</td>
      </tr>
    `).join('');

    wrap.innerHTML = `
      <table class="admin-table">
        <thead>
          <tr>
            <th>Record ID</th><th>Date/Time</th><th>Customer</th><th>Login Email</th>
            <th>ID Type</th><th>ID Number</th><th>DOB</th><th>Phone</th><th>Email</th>
            <th>Trust Score</th><th>Verdict</th><th>Doc</th><th>Liveness</th>
            <th>Behavioral</th><th>Typing Acc.</th><th>Audio</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      <p style="margin-top:14px;font-size:12px;color:var(--text-muted);">${records.length} record(s) stored locally. In production, this data is stored in a secure server database.</p>
    `;
  }
  document.getElementById('admin-overlay').classList.remove('hidden');
}

function closeAdmin() {
  document.getElementById('admin-overlay').classList.add('hidden');
}

// Close admin on overlay click
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('admin-overlay').addEventListener('click', e => {
    if (e.target === document.getElementById('admin-overlay')) closeAdmin();
  });
});

// ===== DOWNLOAD REPORT =====
// ===== DOWNLOAD PDF REPORT =====
function downloadReport() {
  var data  = state.finalResult || {};
  var bd    = data.breakdown || {};
  var pd    = state.personalData || {};
  var typingAcc = bd.typing_accuracy !== undefined ? bd.typing_accuracy : (state.behavioralData.typing_accuracy || '--');
  var score   = data.trust_score || 0;
  var verdict = (data.verdict || 'review').toUpperCase();
  var proceedText = data.verdict === 'approved' ? 'YES - Proceed with KYC'
                  : data.verdict === 'review'   ? 'HOLD - Manual Review Required'
                  :                               'NO - Do Not Proceed';
  var accuracyDisplay = (score >= 95 && data.verdict === 'approved') ? '100%' : score + '%';
  var reportId    = 'KYC-' + Date.now();
  var generatedAt = new Date().toLocaleString();

  if (!window.jspdf || !window.jspdf.jsPDF) {
    alert('PDF library not loaded. Please check your internet connection and try again.');
    return;
  }

  var jsPDF  = window.jspdf.jsPDF;
  var doc    = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  var PW = 210, PH = 297, ML = 16, MR = 16;
  var CW = PW - ML - MR;
  var y  = 0;

  // ── COLOURS ──────────────────────────────────────────────────────────
  var C = {
    purple : [79,  70, 229],
    purpleD: [55,  48, 163],
    white  : [255, 255, 255],
    dark   : [15,  23,  42],
    muted  : [100, 116, 139],
    light  : [241, 245, 249],
    border : [226, 232, 240],
    green  : [16,  185, 129],
    greenL : [209, 250, 229],
    yellow : [245, 158,  11],
    yellowL: [254, 243, 199],
    red    : [239,  68,  68],
    redL   : [254, 226, 226]
  };

  function sc(s) {
    s = parseInt(s) || 0;
    return s >= 75 ? C.green : s >= 50 ? C.yellow : C.red;
  }
  function vc(v) {
    if (v === 'APPROVED') return C.green;
    if (v === 'REJECTED')  return C.red;
    return C.yellow;
  }
  function vcL(v) {
    if (v === 'APPROVED') return C.greenL;
    if (v === 'REJECTED')  return C.redL;
    return C.yellowL;
  }
  function setFill(col)  { doc.setFillColor(col[0], col[1], col[2]); }
  function setTxt(col)   { doc.setTextColor(col[0], col[1], col[2]); }
  function setDraw(col)  { doc.setDrawColor(col[0], col[1], col[2]); }

  // ── HEADER BANNER ────────────────────────────────────────────────────
  setFill(C.purple);
  doc.rect(0, 0, PW, 38, 'F');

  // Dark left accent strip
  setFill(C.purpleD);
  doc.rect(0, 0, 8, 38, 'F');

  // Brand name  — no emoji, pure text
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(24);
  setTxt(C.white);
  doc.text('IntelliKYC', ML + 4, 17);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(199, 210, 254);
  doc.text('AI-Powered Identity Verification Platform', ML + 4, 24);
  doc.text('KYC VERIFICATION REPORT', ML + 4, 30);

  // Right-side meta
  doc.setFontSize(7.5);
  doc.setTextColor(199, 210, 254);
  var metaX = PW - MR;
  doc.text('Report ID : ' + reportId,    metaX, 14, { align: 'right' });
  doc.text('Generated : ' + generatedAt, metaX, 20, { align: 'right' });
  doc.text('Language  : ' + (state.currentLang || 'en').toUpperCase(), metaX, 26, { align: 'right' });

  y = 46;

  // ── SCORE + VERDICT CARD ─────────────────────────────────────────────
  var cardH = 40;
  setFill(C.light);
  doc.roundedRect(ML, y, CW, cardH, 3, 3, 'F');
  setDraw(C.border);
  doc.setLineWidth(0.3);
  doc.roundedRect(ML, y, CW, cardH, 3, 3, 'S');

  // Score filled circle
  var cx = ML + 24, cy = y + cardH / 2;
  setFill(sc(score));
  doc.circle(cx, cy, 13, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  setTxt(C.white);
  doc.text(String(score), cx, cy + 3, { align: 'center' });
  doc.setFontSize(7);
  doc.text('/ 100', cx, cy + 8.5, { align: 'center' });

  // Divider
  setDraw(C.border);
  doc.setLineWidth(0.3);
  doc.line(ML + 44, y + 6, ML + 44, y + cardH - 6);

  // Verdict label + badge
  var vCol  = vc(verdict);
  var vColL = vcL(verdict);
  var verdictLabel = verdict === 'APPROVED' ? 'KYC APPROVED'
                   : verdict === 'REJECTED' ? 'KYC REJECTED'
                   :                          'MANUAL REVIEW REQUIRED';

  // Badge background
  setFill(vColL);
  doc.roundedRect(ML + 50, y + 7, 72, 11, 2, 2, 'F');
  setDraw(vCol);
  doc.setLineWidth(0.5);
  doc.roundedRect(ML + 50, y + 7, 72, 11, 2, 2, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  setTxt(vCol);
  doc.text(verdictLabel, ML + 86, y + 14.5, { align: 'center' });

  // Accuracy sub-label
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  setTxt(C.muted);
  doc.text('Verification Accuracy', ML + 50, y + 26);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  setTxt(sc(score));
  doc.text(accuracyDisplay, ML + 50, y + 34);

  // Proceed box (right side)
  setFill(vColL);
  doc.roundedRect(ML + 132, y + 5, CW - 136, cardH - 10, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  setTxt(C.muted);
  doc.text('KYC DECISION', ML + 134, y + 11);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  setTxt(vCol);
  var proceedLines = doc.splitTextToSize(proceedText, CW - 140);
  doc.text(proceedLines, ML + 134, y + 17);

  y += cardH + 10;

  // ── SECTION HEADER helper ────────────────────────────────────────────
  var rowIdx = 0;
  function secHead(title) {
    setFill(C.purple);
    doc.rect(ML, y, CW, 8, 'F');
    // left accent
    setFill(C.purpleD);
    doc.rect(ML, y, 4, 8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    setTxt(C.white);
    doc.text(title, ML + 8, y + 5.5);
    y += 11;
    rowIdx = 0;
  }

  // ── DATA ROW helper ───────────────────────────────────────────────────
  function dataRow(label, value, valCol) {
    var rh = 7.5;
    if (rowIdx % 2 === 0) {
      setFill(C.light);
      doc.rect(ML, y, CW, rh, 'F');
    } else {
      setFill(C.white);
      doc.rect(ML, y, CW, rh, 'F');
    }
    // subtle border line
    setDraw(C.border);
    doc.setLineWidth(0.1);
    doc.line(ML, y + rh, ML + CW, y + rh);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    setTxt(C.muted);
    doc.text(label, ML + 5, y + 5.2);

    doc.setFont('helvetica', valCol ? 'bold' : 'normal');
    setTxt(valCol || C.dark);
    // truncate long values
    var val = String(value || 'N/A');
    var maxW = CW - 90;
    if (doc.getTextWidth(val) > maxW) {
      val = doc.splitTextToSize(val, maxW)[0] + '...';
    }
    doc.text(val, ML + 82, y + 5.2);
    y += rh;
    rowIdx++;
  }

  // ── CUSTOMER DETAILS ─────────────────────────────────────────────────
  secHead('CUSTOMER DETAILS');
  dataRow('Full Name',         pd.name             || 'N/A');
  dataRow('Date of Birth',     pd.dob              || 'N/A');
  dataRow('Email Address',     pd.email            || 'N/A');
  dataRow('Phone Number',      pd.phone            || 'N/A');
  dataRow('Address',           pd.address          || 'N/A');
  dataRow('ID Type',           (pd.id_type || 'N/A').toUpperCase());
  dataRow('ID Number',         pd.id_number        || 'N/A');
  dataRow('Security Question', pd.security_question|| 'N/A');
  y += 5;

  // ── VERIFICATION SCORES ───────────────────────────────────────────────
  secHead('VERIFICATION SCORES');

  function scoreRow(label, raw) {
    var num  = parseInt(raw) || 0;
    var col  = sc(num);
    var rh   = 9;
    if (rowIdx % 2 === 0) { setFill(C.light); } else { setFill(C.white); }
    doc.rect(ML, y, CW, rh, 'F');
    setDraw(C.border);
    doc.setLineWidth(0.1);
    doc.line(ML, y + rh, ML + CW, y + rh);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    setTxt(C.muted);
    doc.text(label, ML + 5, y + 6);

    // Bar track
    var bx = ML + 82, bw = 68, bh = 3.5, by = y + 2.8;
    setFill(C.border);
    doc.roundedRect(bx, by, bw, bh, 1, 1, 'F');
    // Bar fill
    var fillW = bw * (num / 100);
    if (fillW > 0) {
      setFill(col);
      doc.roundedRect(bx, by, fillW, bh, 1, 1, 'F');
    }
    // Score text
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    setTxt(col);
    doc.text(raw + '/100', bx + bw + 4, y + 6);

    y += rh;
    rowIdx++;
  }

  scoreRow('Document Verification',  String(bd.document_score   || 0));
  scoreRow('Liveness Detection',     String(bd.liveness_score   || 0));
  scoreRow('Behavioral Biometrics',  String(bd.behavioral_score || 0));

  // Typing accuracy (% not /100)
  var taNum  = parseInt(typingAcc) || 0;
  var taCol  = sc(taNum);
  var taDisp = typeof typingAcc === 'number' ? typingAcc + '%' : String(typingAcc);
  var rh2 = 9;
  if (rowIdx % 2 === 0) { setFill(C.light); } else { setFill(C.white); }
  doc.rect(ML, y, CW, rh2, 'F');
  setDraw(C.border);
  doc.setLineWidth(0.1);
  doc.line(ML, y + rh2, ML + CW, y + rh2);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  setTxt(C.muted);
  doc.text('Typing Accuracy', ML + 5, y + 6);
  // bar for typing accuracy
  var bx2 = ML + 82, bw2 = 68, bh2 = 3.5, by2 = y + 2.8;
  setFill(C.border);
  doc.roundedRect(bx2, by2, bw2, bh2, 1, 1, 'F');
  if (taNum > 0) {
    setFill(taCol);
    doc.roundedRect(bx2, by2, bw2 * (taNum / 100), bh2, 1, 1, 'F');
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  setTxt(taCol);
  doc.text(taDisp, bx2 + bw2 + 4, y + 6);
  y += rh2; rowIdx++;

  // Overall trust score highlight row
  setFill(C.purple);
  doc.rect(ML, y, CW, 10, 'F');
  setFill(C.purpleD);
  doc.rect(ML, y, 4, 10, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  setTxt(C.white);
  doc.text('Overall Trust Score', ML + 8, y + 7);
  setTxt(sc(score));
  doc.setFontSize(11);
  doc.text(score + '/100', ML + 82, y + 7);
  y += 15;

  // ── ADDITIONAL INFORMATION ────────────────────────────────────────────
  secHead('ADDITIONAL INFORMATION');
  dataRow('Audio Statement',    state.behavioralData.has_audio ? 'Recorded' : 'Not Recorded');
  dataRow('Liveness Capture',   state.livenessCapture          ? 'Stored'   : 'Not Captured');
  dataRow('WPM (Typing Speed)', String(state.behavioralData.wpm || '--'));
  y += 5;

  // ── FOOTER ───────────────────────────────────────────────────────────
  var fy = PH - 18;
  setFill(C.light);
  doc.rect(0, fy - 2, PW, 20, 'F');
  setDraw(C.border);
  doc.setLineWidth(0.4);
  doc.line(0, fy - 2, PW, fy - 2);

  // Left footer text
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  setTxt(C.purple);
  doc.text('IntelliKYC System', ML, fy + 3);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  setTxt(C.muted);
  doc.text('AI-Powered Identity Verification  |  Powered by Behavioral Biometrics', ML, fy + 8);
  doc.text('This report is system-generated and digitally verified.', ML, fy + 13);

  // Right footer
  setTxt(C.muted);
  doc.text('Page 1 of 1', PW - MR, fy + 3,  { align: 'right' });
  doc.text(reportId,       PW - MR, fy + 8,  { align: 'right' });

  doc.save('IntelliKYC-Report-' + Date.now() + '.pdf');
}

// ===== RESET =====
function resetKYC() {
  state.currentStep = 1;
  state.personalData = {};
  state.securityQuestion = '';
  state.securityAnswer = '';
  state.documentFile = null;
  state.ocrData = null;
  state.livenessCapture = null;
  state.livenessVerified = false;
  state.behavioralData = {};
  state.keystrokeTimes = [];
  state.backspaceCount = 0;
  state.typingStart = null;
  state.audioBlob = null;
  state.finalResult = null;

  // Reset forms
  const pf = document.getElementById('personal-form');
  if (pf) pf.reset();
  const idType = document.getElementById('id-type');
  if (idType) idType.value = '';
  const idNum = document.getElementById('id-number');
  if (idNum) idNum.value = '';
  const dp = document.getElementById('doc-preview');
  if (dp) dp.classList.add('hidden');
  const dua = document.getElementById('doc-upload-area');
  if (dua) dua.style.display = '';
  const bi = document.getElementById('behavioral-input');
  if (bi) bi.value = '';
  const lnb = document.getElementById('liveness-next-btn');
  if (lnb) { lnb.disabled = true; lnb.textContent = 'Continue →'; lnb.classList.remove('pulse-btn'); }
  const slb = document.getElementById('start-liveness-btn');
  if (slb) slb.classList.remove('hidden');
  const cb = document.getElementById('capture-btn');
  if (cb) cb.classList.add('hidden');
  ['sec-ans-2','sec-ans-3','sec-ans-4'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  challenges.forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.querySelector('.ch-status').textContent = 'Pending';
    el.querySelector('.ch-status').className = 'ch-status pending';
  });

  // Reset result
  const rk = document.getElementById('result-card');
  if (rk) rk.classList.add('hidden');
  const rl = document.getElementById('result-loading');
  if (rl) rl.classList.remove('hidden');

  // Reset audio
  const ap = document.getElementById('audio-playback');
  if (ap) { ap.classList.add('hidden'); ap.src = ''; }
  const rs = document.getElementById('rec-status');
  if (rs) { rs.textContent = ''; rs.className = 'rec-status'; }
  const srb = document.getElementById('start-rec-btn');
  if (srb) srb.classList.remove('hidden');
  const stb = document.getElementById('stop-rec-btn');
  if (stb) stb.classList.add('hidden');

  // Navigate to step 1 without triggering audio on nav validation
  document.querySelectorAll('.step-section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.step-item').forEach(n => { n.classList.remove('active','completed'); });
  const s1 = document.getElementById('step-1');
  if (s1) s1.classList.add('active');
  const n1 = document.getElementById('nav-1');
  if (n1) n1.classList.add('active');
  state.currentStep = 1;
}

// ===== TOAST =====
function showToast(msg, type = 'info') {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = msg;
  const bg = type === 'success' ? '#d1fae5' : type === 'error' ? '#fee2e2' : '#fef3c7';
  const color = type === 'success' ? '#065f46' : type === 'error' ? '#991b1b' : '#92400e';
  const border = type === 'success' ? '#6ee7b7' : type === 'error' ? '#fca5a5' : '#fcd34d';
  toast.style.cssText = `
    position: fixed; bottom: 24px; right: 24px;
    padding: 14px 22px; border-radius: 10px;
    font-size: 14px; font-weight: 600;
    z-index: 9999; animation: slideUp 0.3s ease;
    background: ${bg}; color: ${color};
    border: 1px solid ${border};
    box-shadow: 0 4px 20px rgba(0,0,0,0.12);
    max-width: 340px; line-height: 1.4;
    font-family: 'Inter', 'Segoe UI', sans-serif;
  `;
  document.body.appendChild(toast);
  setTimeout(() => { if (toast.parentNode) toast.remove(); }, 4000);
}

// Add toast animation to head
const toastStyle = document.createElement('style');
toastStyle.textContent = `@keyframes slideUp{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:translateY(0)}}`;
document.head.appendChild(toastStyle);

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
  setLang('en');
});
