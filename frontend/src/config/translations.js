/**
 * src/config/translations.js
 * Complete UI translation dictionary for ASHA Saathi.
 * Supports: en-IN (English), hi-IN (Hindi), kn-IN (Kannada).
 */

export const TRANSLATIONS = {
  'en-IN': {
    // Branding & Header
    app_title: 'ASHA Saathi',
    app_sub_badge: 'आशा साथी',
    app_tagline: 'Voice-First Visit Companion',
    worker_name: 'Rekha Sharma',
    role_asha: 'ASHA Worker',
    area_default: 'Sub-Centre Rampur, Ward 4',

    // Demo Mode Banner
    demo_banner_title: 'DEMO MODE',
    demo_banner_text: 'All data is fictional sample data. No real health info.',
    keyless: 'Keyless',

    // Language Selector
    select_language: 'Select Language',
    interaction_language: 'Interaction Language:',
    device_speech_note: 'Speech support depends on your device and browser.',

    // Navigation
    nav_home: 'Home',
    nav_record: 'Record',
    nav_confirm: 'Confirm',
    nav_beneficiary: 'Beneficiary',

    // Dashboard Screen
    greeting_namaste: 'Namaste 🙏',
    btn_record_visit: 'Record Household Visit',
    visits_today: 'Visits Today',
    followups_due: 'Follow-ups Due',
    todays_followups: "Today's Follow-ups",
    followups_subtitle: 'Follow-up reminders for mothers and infants in your ward.',
    due_today: 'Due Today',
    due_badge: 'Due',
    view: 'View',
    recent_beneficiaries: 'Recent Beneficiaries',
    beneficiaries_subtitle: 'Registered mothers and children in your ward.',
    btn_read_aloud: '🔊 Read Follow-ups Aloud',
    read_aloud_placeholder: 'Spoken briefing will be activated in Prompt 1.4',
    loading_data: 'Loading records...',
    loading_followups: 'Loading follow-up tasks...',
    loading_beneficiaries: 'Loading beneficiaries...',
    empty_followups: 'No pending follow-ups for today 🎉',
    empty_beneficiaries: 'No beneficiaries registered yet.',
    error_load_title: 'Unable to Load Data',
    error_load_desc: 'Could not connect to service. Please check connection and try again.',
    btn_retry: 'Retry 🔄',
    last_visit: 'Last visit:',
    status_pending: 'Pending',
    status_completed: 'Completed',
    route_quick_links: 'Route Quick Links (Prompt 1.1 Test):',

    // Record Screen
    record_visit_title: 'Record Visit',
    record_visit_subtitle: 'Speak or type your household visit summary',
    speech_language: 'Speech & UI Language:',
    active: 'Active',
    tap_to_speak_prefix: 'Tap mic to speak in',
    example_prompt: 'Example: "Visited Sunita Devi today. Blood pressure was normal. Gave IFA tablets and scheduled next visit on 5th December."',
    speech_upcoming_note: '(Browser speech recognition integration will be connected in Prompt 1.4)',
    type_transcript_fallback: 'Or Type Visit Transcript (Fallback):',
    sample_transcript: 'Visited Sunita Devi, age 24. ANC 3rd checkup. Weight 54kg, BP 120/80. Advised IFA tablets.',
    proceed_to_confirm: 'Proceed to Extraction & Confirmation →',
    recognition_code: 'Recognition Code:',

    // Confirm Screen
    confirm_title: 'Confirm Visit Details',
    confirm_subtitle: 'Review structured draft before saving',
    confirmation_required_title: '⚠️ Explicit Confirmation Required',
    confirmation_required_desc: 'Nothing is saved until you review and confirm each extracted value. Missing values are never invented.',
    proposed_fields: 'Proposed Extracted Fields (Sample)',
    beneficiary_name_label: 'Beneficiary Name:',
    beneficiary_name_val: 'Sunita Devi',
    visit_type_label: 'Visit Type:',
    visit_type_val: 'ANC Visit',
    blood_pressure_label: 'Blood Pressure:',
    blood_pressure_val: '120/80 mmHg',
    next_followup_label: 'Next Follow-up Date:',
    next_followup_val: '2026-12-05',
    maternal_weight_label: 'Maternal Weight:',
    status_stated: 'stated',
    status_missing: 'Not stated (missing)',
    btn_confirm_save: 'Confirm & Save Record →',
    btn_back_record: '← Back to Recording',

    // Beneficiary Screen
    beneficiary_profile: 'Beneficiary Profile',
    beneficiary_sample_name: 'Sunita Devi',
    age_label: 'Age: 24 • Rampur Village, Ward 4',
    category_anc: 'Category: Pregnant Woman (ANC)',
    visit_history: 'Visit History (Date Order)',
    visit_1_date: '2026-11-28 (Today)',
    visit_1_desc: 'ANC 3rd Checkup • BP 120/80 • IFA supplied',
    visit_2_date: '2026-10-15',
    visit_2_desc: 'ANC 2nd Checkup • Weight 52kg • Nutrition advice',
    confirmed_badge: 'Confirmed',
    btn_return_dashboard: '← Return to Dashboard',

    // Shared labels
    screen_label: 'Screen:',
  },

  'hi-IN': {
    // Branding & Header
    app_title: 'आशा साथी',
    app_sub_badge: 'ASHA Saathi',
    app_tagline: 'आवाज-आधारित भेंट सहायक',
    worker_name: 'रेखा शर्मा',
    role_asha: 'आशा कार्यकर्ता',
    area_default: 'उप-केंद्र रामपुर, वार्ड 4',

    // Demo Mode Banner
    demo_banner_title: 'डेमो मोड',
    demo_banner_text: 'सभी जानकारी काल्पनिक नमूना डेटा है। कोई वास्तविक स्वास्थ्य विवरण नहीं।',
    keyless: 'बिना कुंजी',

    // Language Selector
    select_language: 'भाषा चुनें',
    interaction_language: 'बातचीत की भाषा:',
    device_speech_note: 'आवाज पहचान आपके फोन और ब्राउज़र पर निर्भर करती है।',

    // Navigation
    nav_home: 'होम',
    nav_record: 'रिकॉर्ड',
    nav_confirm: 'पुष्टि करें',
    nav_beneficiary: 'लाभार्थी',

    // Dashboard Screen
    greeting_namaste: 'नमस्ते 🙏',
    btn_record_visit: 'गृह भेंट रिकॉर्ड करें',
    visits_today: 'आज की भेंट',
    followups_due: 'बाकी फॉलो-अप',
    todays_followups: 'आज के फॉलो-अप',
    followups_subtitle: 'आपके क्षेत्र में माताओं और शिशुओं के लिए जरूरी फॉलो-अप।',
    due_today: 'आज देय',
    due_badge: 'बाकी',
    view: 'देखें',
    recent_beneficiaries: 'हाल के लाभार्थी',
    beneficiaries_subtitle: 'आपके वार्ड में पंजीकृत माताएं और बच्चे।',
    btn_read_aloud: '🔊 फॉलो-अप बोलकर सुनें',
    read_aloud_placeholder: 'आवाज से पढ़ने की सुविधा प्रॉम्ट 1.4 में सक्रिय होगी',
    loading_data: 'रिकॉर्ड लोड हो रहे हैं...',
    loading_followups: 'फॉलो-अप कार्य लोड हो रहे हैं...',
    loading_beneficiaries: 'लाभार्थियों की सूची लोड हो रही है...',
    empty_followups: 'आज के लिए कोई बाकी फॉलो-अप नहीं है 🎉',
    empty_beneficiaries: 'अभी तक कोई लाभार्थी पंजीकृत नहीं है।',
    error_load_title: 'डेटा लोड करने में असमर्थ',
    error_load_desc: 'सर्वर से संपर्क नहीं हो सका। कृपया कनेक्शन जांचें और पुनः प्रयास करें।',
    btn_retry: 'पुनः प्रयास करें 🔄',
    last_visit: 'अंतिम भेंट:',
    status_pending: 'बाकी',
    status_completed: 'पूर्ण',
    route_quick_links: 'स्क्रीन त्वरित लिंक (प्रॉम्ट 1.1 परीक्षण):',

    // Record Screen
    record_visit_title: 'भेंट रिकॉर्ड करें',
    record_visit_subtitle: 'अपनी गृह भेंट का सारांश बोलें या टाइप करें',
    speech_language: 'आवाज और स्क्रीन भाषा:',
    active: 'सक्रिय',
    tap_to_speak_prefix: 'माइक दबाकर बोलें:',
    example_prompt: 'उदाहरण: "आज सुनीता देवी के घर गए। रक्तचाप सामान्य था। आयरन (आईएफए) की गोलियां दीं और अगली भेंट 5 दिसंबर को तय की।"',
    speech_upcoming_note: '(ब्राउज़र आवाज पहचान प्रॉम्ट 1.4 में जोड़ी जाएगी)',
    type_transcript_fallback: 'या भेंट का विवरण लिखें (वैकल्पिक):',
    sample_transcript: 'सुनीता देवी से मिले, उम्र 24। एएनसी तीसरी जांच। वजन 54 किग्रा, बीपी 120/80। आईएफए गोलियों की सलाह दी।',
    proceed_to_confirm: 'निकासी और पुष्टि के लिए आगे बढ़ें →',
    recognition_code: 'पहचान कोड:',

    // Confirm Screen
    confirm_title: 'भेंट विवरण की पुष्टि करें',
    confirm_subtitle: 'सहेजने से पहले निकाले गए विवरण की जांच करें',
    confirmation_required_title: '⚠️ स्पष्ट पुष्टि आवश्यक है',
    confirmation_required_desc: 'जब तक आप प्रत्येक विवरण की समीक्षा और पुष्टि नहीं करते, तब तक कुछ भी सहेजा नहीं जाएगा। छूटे हुए मान कभी मनगढ़ंत नहीं भरे जाते।',
    proposed_fields: 'प्रस्तावित निकाले गए फ़ील्ड (नमूना)',
    beneficiary_name_label: 'लाभार्थी का नाम:',
    beneficiary_name_val: 'सुनीता देवी',
    visit_type_label: 'भेंट का प्रकार:',
    visit_type_val: 'एएनसी भेंट (गर्भावस्था जांच)',
    blood_pressure_label: 'रक्तचाप (बीपी):',
    blood_pressure_val: '120/80 mmHg',
    next_followup_label: 'अगली फॉलो-अप तिथि:',
    next_followup_val: '2026-12-05',
    maternal_weight_label: 'माता का वजन:',
    status_stated: 'कहा गया',
    status_missing: 'नहीं बताया गया (अनुपस्थित)',
    btn_confirm_save: 'पुष्टि करें और रिकॉर्ड सहेजें →',
    btn_back_record: '← रिकॉर्डिंग पर वापस जाएं',

    // Beneficiary Screen
    beneficiary_profile: 'लाभार्थी प्रोफ़ाइल',
    beneficiary_sample_name: 'सुनीता देवी',
    age_label: 'उम्र: 24 • रामपुर गांव, वार्ड 4',
    category_anc: 'श्रेणी: गर्भवती महिला (एएनसी)',
    visit_history: 'भेंट इतिहास (तिथि अनुसार)',
    visit_1_date: '2026-11-28 (आज)',
    visit_1_desc: 'एएनसी 3री जांच • बीपी 120/80 • आईएफए दवा दी गई',
    visit_2_date: '2026-10-15',
    visit_2_desc: 'एएनसी 2री जांच • वजन 52 किग्रा • पोषण परामर्श',
    confirmed_badge: 'पुष्टीकृत',
    btn_return_dashboard: '← डैशबोर्ड पर वापस जाएं',

    // Shared labels
    screen_label: 'स्क्रीन:',
  },

  'kn-IN': {
    // Branding & Header
    app_title: 'ಆಶಾ ಸಾಥಿ',
    app_sub_badge: 'ASHA Saathi',
    app_tagline: 'ಧ್ವನಿ-ಆಧಾರಿತ ಭೇಟಿ ಸಹಾಯಕ',
    worker_name: 'ರೇಖಾ ಶರ್ಮಾ',
    role_asha: 'ಆಶಾ ಕಾರ್ಯಕರ್ತೆ',
    area_default: 'ಉಪ-ಕೇಂದ್ರ ರಾಂಪುರ, ವಾರ್ಡ್ 4',

    // Demo Mode Banner
    demo_banner_title: 'ಡೆಮೊ ಮೋಡ್',
    demo_banner_text: 'ಎಲ್ಲಾ ಮಾಹಿತಿಯು ಕಾಲ್ಪನಿಕ ಮಾದರಿ ಡೇಟಾ ಆಗಿದೆ. ಯಾವುದೇ ನೈಜ ಆರೋಗ್ಯ ಮಾಹಿತಿಯಿಲ್ಲ.',
    keyless: 'ಕೀ ರಹಿತ',

    // Language Selector
    select_language: 'ಭಾಷೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ',
    interaction_language: 'ಸಂವಹನ ಭಾಷೆ:',
    device_speech_note: 'ಧ್ವನಿ ಗುರುತಿಸುವಿಕೆ ನಿಮ್ಮ ಫೋನ್ ಮತ್ತು ಬ್ರೌಸರ್ ಮೇಲೆ ಅವಲಂಬಿತವಾಗಿರುತ್ತದೆ.',

    // Navigation
    nav_home: 'ಮುಖಪುಟ',
    nav_record: 'ದಾಖಲಿಸಿ',
    nav_confirm: 'ದೃಢೀಕರಿಸಿ',
    nav_beneficiary: 'ಫಲಾನುಭವಿ',

    // Dashboard Screen
    greeting_namaste: 'ನಮಸ್ಕಾರ 🙏',
    btn_record_visit: 'ಮನೆ ಭೇಟಿ ದಾಖಲಿಸಿ',
    visits_today: 'ಇಂದಿನ ಭೇಟಿಗಳು',
    followups_due: 'ಬಾಕಿ ಫಾಲೋ-ಅಪ್',
    todays_followups: 'ಇಂದಿನ ಫಾಲೋ-ಅಪ್‌ಗಳು',
    followups_subtitle: 'ನಿಮ್ಮ ವಾರ್ಡ್‌ನ ತಾಯಂದಿರು ಮತ್ತು ಶಿಶುಗಳಿಗೆ ಫಾಲೋ-ಅಪ್ ಜ್ಞಾಪನೆಗಳು.',
    due_today: 'ಇಂದು ಬಾಕಿ',
    due_badge: 'ಬಾಕಿ',
    view: 'ನೋಡಿ',
    recent_beneficiaries: 'ಇತ್ತೀಚಿನ ಫಲಾನುಭವಿಗಳು',
    beneficiaries_subtitle: 'ನಿಮ್ಮ ವಾರ್ಡ್‌ನಲ್ಲಿ ನೋಂದಾಯಿಸಲಾದ ತಾಯಂದಿರು ಮತ್ತು ಮಕ್ಕಳು.',
    btn_read_aloud: '🔊 ಫಾಲೋ-ಅಪ್ ಜೋರಾಗಿ ಓದಿ',
    read_aloud_placeholder: 'ಧ್ವನಿ ಬ್ರೀಫಿಂಗ್ ಅನ್ನು ಪ್ರಾಂಪ್ಟ್ 1.4 ರಲ್ಲಿ ಸಕ್ರಿಯಗೊಳಿಸಲಾಗುತ್ತದೆ',
    loading_data: 'ದಾಖಲೆಗಳು ಲೋಡ್ ಆಗುತ್ತಿವೆ...',
    loading_followups: 'ಫಾಲೋ-ಅಪ್ ಕಾರ್ಯಗಳು ಲೋಡ್ ಆಗುತ್ತಿವೆ...',
    loading_beneficiaries: 'ಫಲಾನುಭವಿಗಳ ಪಟ್ಟಿ ಲೋಡ್ ಆಗುತ್ತಿದೆ...',
    empty_followups: 'ಇಂದು ಯಾವುದೇ ಬಾಕಿ ಫಾಲೋ-ಅಪ್ ಇಲ್ಲ 🎉',
    empty_beneficiaries: 'ಇನ್ನೂ ಯಾವುದೇ ಫಲಾನುಭವಿಗಳು ನೋಂದಾಯಿಸಲ್ಪಟ್ಟಿಲ್ಲ.',
    error_load_title: 'ಡೇಟಾ ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಿಲ್ಲ',
    error_load_desc: 'ಸರ್ವರ್ ಸಂಪರ್ಕ ವಿಫಲವಾಗಿದೆ. ದಯವಿಟ್ಟು ಸಂಪರ್ಕವನ್ನು ಪರಿಶೀಲಿಸಿ ಮತ್ತು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
    btn_retry: 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ 🔄',
    last_visit: 'ಕೊನೆಯ ಭೇಟಿ:',
    status_pending: 'ಬಾಕಿ',
    status_completed: 'ಪೂರ್ಣಗೊಂಡಿದೆ',
    route_quick_links: 'ಸ್ಕ್ರೀನ್ ತ್ವರಿತ ಲಿಂಕ್‌ಗಳು (ಪ್ರಾಂಪ್ಟ್ 1.1 ಪರೀಕ್ಷೆ):',

    // Record Screen
    record_visit_title: 'ಭೇಟಿ ದಾಖಲಿಸಿ',
    record_visit_subtitle: 'ನಿಮ್ಮ ಮನೆ ಭೇಟಿಯ ಸಾರಾಂಶವನ್ನು ಮಾತನಾಡಿ ಅಥವಾ ಟೈಪ್ ಮಾಡಿ',
    speech_language: 'ಧ್ವನಿ ಮತ್ತು ಪರದೆಯ ಭಾಷೆ:',
    active: 'ಸಕ್ರಿಯ',
    tap_to_speak_prefix: 'ಮಾತನಾಡಲು ಮೈಕ್ ಒತ್ತಿರಿ:',
    example_prompt: 'ಉದಾಹರಣೆ: "ಇಂದು ಸುನೀತಾ ದೇವಿ ಅವರ ಮನೆಗೆ ಭೇಟಿ ನೀಡಿದೆವು. ರಕ್ತದೊತ್ತಡ ಸಾಮಾನ್ಯವಾಗಿದೆ. ಐಎಫ್‌ಎ ಮಾತ್ರೆಗಳನ್ನು ನೀಡಿದೆವು ಮತ್ತು ಮುಂದಿನ ಭೇಟಿಯನ್ನು ಡಿಸೆಂಬರ್ 5 ಕ್ಕೆ ನಿಗದಿಪಡಿಸಿದೆವು."',
    speech_upcoming_note: '(ಬ್ರೌಸರ್ ಧ್ವನಿ ಗುರುತಿಸುವಿಕೆಯನ್ನು ಪ್ರಾಂಪ್ಟ್ 1.4 ರಲ್ಲಿ ಜೋಡಿಸಲಾಗುವುದು)',
    type_transcript_fallback: 'ಅಥವಾ ಭೇಟಿಯ ವಿವರ ಟೈಪ್ ಮಾಡಿ (ಪರ್ಯಾಯ):',
    sample_transcript: 'ಸುನೀತಾ ದೇವಿ ಅವರನ್ನು ಭೇಟಿ ಮಾಡಿದೆವು, ವಯಸ್ಸು 24. ಎಎನ್‌ಸಿ 3ನೇ ತಪಾಸಣೆ. ತೂಕ 54 ಕೆಜಿ, ಬಿಪಿ 120/80. ಐಎಫ್‌ಎ ಮಾತ್ರೆಗಳ ಸಲಹೆ.',
    proceed_to_confirm: 'ಹೊರತೆಗೆಯುವಿಕೆ ಮತ್ತು ದೃಢೀಕರಣಕ್ಕೆ ಮುಂದುವರಿಯಿರಿ →',
    recognition_code: 'ಗುರುತಿಸುವಿಕೆ ಕೋಡ್:',

    // Confirm Screen
    confirm_title: 'ಭೇಟಿ ವಿವರಗಳನ್ನು ದೃಢೀಕರಿಸಿ',
    confirm_subtitle: 'ಉಳಿಸುವ ಮೊದಲು ರಚನಾತ್ಮಕ ಕರಡನ್ನು ಪರಿಶೀಲಿಸಿ',
    confirmation_required_title: '⚠️ ಸ್ಪಷ್ಟ ದೃಢೀಕರಣ ಅಗತ್ಯವಿದೆ',
    confirmation_required_desc: 'ನೀವು ಪ್ರತಿಯೊಂದು ವಿವರವನ್ನು ಪರಿಶೀಲಿಸಿ ದೃಢೀಕರಿಸುವವರೆಗೆ ಏನನ್ನೂ ಉಳಿಸಲಾಗುವುದಿಲ್ಲ. ಕಾಣೆಯಾದ ಮೌಲ್ಯಗಳನ್ನು ಎಂದಿಗೂ ಊಹಿಸಿ ಬರೆಯಲಾಗುವುದಿಲ್ಲ.',
    proposed_fields: 'ಪ್ರಸ್ತಾಪಿತ ಹೊರತೆಗೆಯಲಾದ ವಿವರಗಳು (ಮಾದರಿ)',
    beneficiary_name_label: 'ಫಲಾನುಭವಿಯ ಹೆಸರು:',
    beneficiary_name_val: 'ಸುನೀತಾ ದೇವಿ',
    visit_type_label: 'ಭೇಟಿಯ ಪ್ರಕಾರ:',
    visit_type_val: 'ಎಎನ್‌ಸಿ ಭೇಟಿ (ಗರ್ಭಧಾರಣಾ ತಪಾಸಣೆ)',
    blood_pressure_label: 'ರಕ್ತದೊತ್ತಡ (ಬಿಪಿ):',
    blood_pressure_val: '120/80 mmHg',
    next_followup_label: 'ಮುಂದಿನ ಫಾಲೋ-ಅಪ್ ದಿನಾಂಕ:',
    next_followup_val: '2026-12-05',
    maternal_weight_label: 'ತಾಯಿಯ ತೂಕ:',
    status_stated: 'ಹೇಳಲಾಗಿದೆ',
    status_missing: 'ಹೇಳಲಾಗಿಲ್ಲ (ಕಾಣೆಯಾಗಿದೆ)',
    btn_confirm_save: 'ದೃಢೀಕರಿಸಿ ಮತ್ತು ದಾಖಲೆಯನ್ನು ಉಳಿಸಿ →',
    btn_back_record: '← ರೆಕಾರ್ಡಿಂಗ್‌ಗೆ ಹಿಂತಿರುಗಿ',

    // Beneficiary Screen
    beneficiary_profile: 'ಫಲಾನುಭವಿ ಪ್ರೊಫೈಲ್',
    beneficiary_sample_name: 'ಸುನೀತಾ ದೇವಿ',
    age_label: 'ವಯಸ್ಸು: 24 • ರಾಂಪುರ ಗ್ರಾಮ, ವಾರ್ಡ್ 4',
    category_anc: 'ವರ್ಗ: ಗರ್ಭಿಣಿ ಮಹಿಳೆ (ಎಎನ್‌ಸಿ)',
    visit_history: 'ಭೇಟಿ ಇತಿಹಾಸ (ದಿನಾಂಕ ಕ್ರಮದಲ್ಲಿ)',
    visit_1_date: '2026-11-28 (ಇಂದು)',
    visit_1_desc: 'ಎಎನ್‌ಸಿ 3ನೇ ತಪಾಸಣೆ • ಬಿಪಿ 120/80 • ಐಎಫ್‌ಎ ನೀಡಲಾಗಿದೆ',
    visit_2_date: '2026-10-15',
    visit_2_desc: 'ಎಎನ್‌ಸಿ 2ನೇ ತಪಾಸಣೆ • ತೂಕ 52 ಕೆಜಿ • ಪೌಷ್ಟಿಕಾಂಶದ ಸಲಹೆ',
    confirmed_badge: 'ದೃಢೀಕರಿಸಲಾಗಿದೆ',
    btn_return_dashboard: '← ಮುಖಪುಟಕ್ಕೆ ಹಿಂತಿರುಗಿ',

    // Shared labels
    screen_label: 'ಸ್ಕ್ರೀನ್:',
  },
};
