/**
 * src/utils/speechHarmonizer.js
 * Bridges Speech Harmonization with CodeSwitchParser.
 */

import {
  harmonizeCodeSwitching,
  extractStructuredVisitFromTranscript,
} from './codeSwitchParser';

export { harmonizeCodeSwitching as harmonizeMixedTranscript };
export { extractStructuredVisitFromTranscript };

/**
 * Authentic Field Code-Switching Presets
 * Represents actual multi-lingual speech used by ASHA workers in Indian households.
 */
export const CODE_SWITCHING_PRESETS = [
  {
    id: 'hinglish_anc',
    title: 'Hinglish: ANC Checkup (Sunita Devi)',
    category: 'ANC Visit',
    language: 'Hinglish (हिन्दी + English)',
    text: 'Sunita Devi ka ANC 3rd checkup kiya. BP 120/80 normal tha. Weight 54 kg. IFA ki 30 tablets di aur next follow-up 5th December ko schedule kiya.',
  },
  {
    id: 'hinglish_pnc',
    title: 'Hinglish: PNC Newborn Care (Pooja Kumari)',
    category: 'PNC Visit',
    language: 'Hinglish (हिन्दी + English)',
    text: 'Pooja Kumari ke ghar PNC visit kiya. Baby ka weight 2.8 kg hai, cord care normal hai, mother ko breastfeeding advice diya.',
  },
  {
    id: 'kanglish_anc',
    title: 'Kanglish: ANC Visit (Sunita Devi)',
    category: 'ANC Visit',
    language: 'Kanglish (ಕನ್ನಡ + English)',
    text: 'Sunita Devi avara manege ANC visit madidevu. BP check madi 120/80 normal ide. Weight 54 kg ide. IFA tablets kottu next visit December 5th ge fix madidevu.',
  },
  {
    id: 'hindi_script_anc',
    title: 'Devanagari Mixed: ANC Visit (सुनीता देवी)',
    category: 'ANC Visit',
    language: 'Hindi + English terms',
    text: 'सुनीता देवी का एएनसी तीसरी जांच की। बीपी 120/80 था। वजन 54 किलो। आईएफए गोलियां दीं और अगली तारीख 5 दिसंबर तय की।',
  },
  {
    id: 'english_anc',
    title: 'English: ANC Follow-up (Sunita Devi)',
    category: 'ANC Visit',
    language: 'English (India)',
    text: 'Visited Sunita Devi today. ANC 3rd visit. Blood pressure was normal 120/80. Weight 54 kg. Gave IFA tablets and scheduled next visit on 5th December.',
  },
];
