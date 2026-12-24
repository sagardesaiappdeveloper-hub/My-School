/**
 * Fast, offline-ready Romanized Marathi -> Devanagari transliterator.
 * Handles common Marathi words accurately and converts general phonetic words.
 * Also provides an optional server-side Gemini refinement helper.
 */
import { getAuthJsonHeaders } from './firebase';

const COMMON_WORDS: Record<string, string> = {
  namaskar: 'नमस्कार',
  namaste: 'नमस्ते',
  swagat: 'स्वागत',
  ahe: 'आहे',
  aahe: 'आहे',
  aahet: 'आहेत',
  ahet: 'आहेत',
  nahi: 'नाही',
  naahi: 'नाही',
  ho: 'हो',
  hoy: 'होय',
  ani: 'आणि',
  aani: 'आणि',
  pan: 'पण',
  ki: 'की',
  te: 'ते',
  tya: 'त्या',
  tyacha: 'त्याचा',
  tyachi: 'त्याची',
  tyanche: 'त्यांचे',
  amchya: 'आमच्या',
  aamchya: 'आमच्या',
  amche: 'आमचे',
  aamche: 'आमचे',
  amhi: 'आम्ही',
  tumhi: 'तुम्ही',
  tumche: 'तुमचे',
  tumchya: 'तुमच्या',
  aple: 'आपले',
  aaple: 'आपले',
  aaplya: 'आपल्या',
  aplya: 'आपल्या',
  sarva: 'सर्व',
  sarvanna: 'सर्वांना',
  manapurvak: 'मनःपूर्वक',
  nimantran: 'निमंत्रण',
  patrika: 'पत्रिका',
  karyakram: 'कार्यक्रम',
  samarambh: 'समारंभ',
  sohala: 'सोहळा',
  lagna: 'लग्न',
  vivah: 'विवाह',
  shubh: 'शुभ',
  vadhdivas: 'वाढदिवस',
  wadhdivas: 'वाढदिवस',
  abhishtachintan: 'अभीष्टचिंतन',
  pooja: 'पूजा',
  puja: 'पूजा',
  satyanarayan: 'सत्यनारायण',
  vastushanti: 'वास्तुशांती',
  waastushanti: 'वास्तुशांती',
  gruhpravesh: 'गृहप्रवेश',
  grihapravesh: 'गृहप्रवेश',
  naamkaran: 'नामकरण',
  namkaran: 'नामकरण',
  barase: 'बारसे',
  munj: 'मुंज',
  upanayan: 'उपनयन',
  sakharpuda: 'साखरपुडा',
  haldi: 'हळदी',
  mandap: 'मंडप',
  muhurt: 'मुहूर्त',
  mahurat: 'मुहूर्त',
  tarikh: 'तारीख',
  vel: 'वेळ',
  thikan: 'ठिकाण',
  patta: 'पत्ता',
  sampark: 'संपर्क',
  nav: 'नाव',
  naav: 'नाव',
  gaon: 'गाव',
  gav: 'गाव',
  jilha: 'जिल्हा',
  taluka: 'तालुका',
  pune: 'पुणे',
  mumbai: 'मुंबई',
  satara: 'सातारा',
  sangli: 'सांगली',
  kolhapur: 'कोल्हापूर',
  solapur: 'सोलापूर',
  nashik: 'नाशिक',
  nagpur: 'नागपूर',
  thane: 'ठाणे',
  aurangabad: 'छत्रपती संभाजीनगर',
  mitra: 'मित्र',
  maitri: 'मैत्री',
  parivar: 'परिवार',
  kutumb: 'कुटुंब',
  yajman: 'यजमान',
  nimantrak: 'निमंत्रक',
  dhanyawad: 'धन्यवाद',
  dhanyavad: 'धन्यवाद',
  abhinandan: 'अभिनंदन',
  shubhechha: 'शुभेच्छा',
  shubhechchha: 'शुभेच्छा',
  ya: 'या',
  ye: 'ये',
  yet: 'येत',
  yaave: 'यावे',
  yave: 'यावे',
  upasthit: 'उपस्थित',
  raha: 'राहा',
  rahave: 'राहावे',
  kripya: 'कृपया',
  kripaya: 'कृपया',
  aashirwad: 'आशीर्वाद',
  ashirwad: 'आशीर्वाद',
  shree: 'श्री',
  shri: 'श्री',
  ganesh: 'गणेश',
  ganpati: 'गणपती',
  bappa: 'बाप्पा',
  sagar: 'सागर',
  desai: 'देसाई',
  patil: 'पाटील',
  jadhav: 'जाधव',
  shinde: 'शिंदे',
  kulkarni: 'कुलकर्णी',
  joshi: 'जोशी',
  deshmukh: 'देशमुख',
  pawar: 'पवार',
  chavan: 'चव्हाण',
  sawant: 'सावंत',
  bhosale: 'भोसले',
  more: 'मोरे',
  gaikwad: 'गायकवाड',
  mane: 'माने',
  kadam: 'कदम',
  salunkhe: 'साळुंखे',
  mohite: 'मोहिते',
  sakali: 'सकाळी',
  dupari: 'दुपारी',
  sandhyakali: 'संध्याकाळी',
  ratrichya: 'रात्रीच्या',
  vajta: 'वाजता',
  ravivar: 'रविवार',
  somvar: 'सोमवार',
  mangalvar: 'मंगळवार',
  budhvar: 'बुधवार',
  guruvar: 'गुरुवार',
  shukravar: 'शुक्रवार',
  shanivar: 'शनिवार',
  snan: 'स्नान',
  mahaprasad: 'महाप्रसाद',
  bhojan: 'भोजन',
  snehbhojan: 'स्नेहभोजन',
  priti: 'प्रीती',
  preeti: 'प्रीती',
  chi: 'चि.',
  sau: 'सौ.',
  ka: 'कै.',
  dnyan: 'ज्ञान',
  gnyan: 'ज्ञान',
  mangal: 'मंगल',
  karyalaya: 'कार्यालय',
  hall: 'हॉल',
  sabha: 'सभा',
  sabhagruh: 'सभागृह',
  mandir: 'मंदिर',
  nagar: 'नगर',
  chowk: 'चौक',
  road: 'रोड',
  rasta: 'रस्ता',
  shala: 'शाळा',
  aathavan: 'आठवण',
  aathavani: 'आठवणी',
  kshan: 'क्षण',
};

const CONSONANTS: Array<[string, string]> = [
  ['ksh', 'क्ष'],
  ['dny', 'ज्ञ'],
  ['gny', 'ज्ञ'],
  ['shr', 'श्र'],
  ['chh', 'छ'],
  ['kh', 'ख'],
  ['gh', 'घ'],
  ['ch', 'च'],
  ['jh', 'झ'],
  ['th', 'थ'],
  ['dh', 'ध'],
  ['ph', 'फ'],
  ['bh', 'भ'],
  ['sh', 'श'],
  ['nh', 'न्ह'],
  ['mh', 'म्ह'],
  ['lh', 'ल्ह'],
  ['ng', 'ङ'],
  ['ny', 'ञ'],
  ['k', 'क'],
  ['g', 'ग'],
  ['j', 'ज'],
  ['t', 'त'],
  ['d', 'द'],
  ['n', 'न'],
  ['p', 'प'],
  ['f', 'फ'],
  ['b', 'ब'],
  ['m', 'म'],
  ['y', 'य'],
  ['r', 'र'],
  ['l', 'ल'],
  ['v', 'व'],
  ['w', 'व'],
  ['s', 'स'],
  ['h', 'ह'],
  ['z', 'झ'],
  ['q', 'क'],
  ['c', 'क'],
  ['x', 'क्स'],
  ['T', 'ट'],
  ['D', 'ड'],
  ['N', 'ण'],
  ['L', 'ळ'],
  ['S', 'ष'],
];

const VOWELS_INDEPENDENT: Array<[string, string]> = [
  ['aa', 'आ'],
  ['ee', 'ई'],
  ['oo', 'ऊ'],
  ['ai', 'ऐ'],
  ['au', 'औ'],
  ['ou', 'औ'],
  ['ri', 'ऋ'],
  ['a', 'अ'],
  ['i', 'इ'],
  ['u', 'उ'],
  ['e', 'ए'],
  ['o', 'ओ'],
];

const VOWELS_MATRA: Array<[string, string]> = [
  ['aa', 'ा'],
  ['ee', 'ी'],
  ['oo', 'ू'],
  ['ai', 'ै'],
  ['au', 'ौ'],
  ['ou', 'ौ'],
  ['a', ''],
  ['i', 'ि'],
  ['u', 'ु'],
  ['e', 'े'],
  ['o', 'ो'],
];

const HALANT = '्';

function matchPrefix(input: string, pos: number, table: Array<[string, string]>): [string, number] | null {
  for (const [latin, dev] of table) {
    if (input.startsWith(latin, pos)) {
      return [dev, latin.length];
    }
  }
  return null;
}

export function transliterateWordToMarathi(rawWord: string): string {
  if (!rawWord) return '';
  // Skip words that already contain Devanagari or have no Latin letters
  if (/[\u0900-\u097F]/.test(rawWord) || !/[a-zA-Z]/.test(rawWord)) {
    return rawWord;
  }

  // Keep leading/trailing punctuation intact
  const m = rawWord.match(/^([^a-zA-Z]*)([a-zA-Z]+)([^a-zA-Z]*)$/);
  if (!m) return rawWord;
  const [, prefix, core, suffix] = m;

  // Preserve short uppercase acronyms like "API" or "PDF"
  if (core.length <= 4 && /^[A-Z]+$/.test(core)) {
    return rawWord;
  }

  const lower = core.toLowerCase();
  if (COMMON_WORDS[lower]) {
    return `${prefix}${COMMON_WORDS[lower]}${suffix}`;
  }

  // Keep case-sensitive Marathi retroflex markers T, D, N, L, S when used inside a word
  const src = core.replace(/^[A-Z]/, (c) => c.toLowerCase());
  let i = 0;
  let out = '';

  while (i < src.length) {
    // Handle nasal 'n' or 'm' before consonant as anusvara when mid-word
    const ch = src[i];
    if (
      (ch === 'n' || ch === 'm') &&
      i > 0 &&
      i + 1 < src.length &&
      !'aeiouAEIOUyYh'.includes(src[i + 1])
    ) {
      out += 'ं';
      i += 1;
      continue;
    }

    const cons = matchPrefix(src, i, CONSONANTS);
    if (cons) {
      const [cDev, cLen] = cons;
      i += cLen;
      const matra = matchPrefix(src, i, VOWELS_MATRA);
      if (matra) {
        const [mDev, mLen] = matra;
        out += cDev + mDev;
        i += mLen;
      } else if (i < src.length) {
        // Consonant cluster -> add halant
        out += cDev + HALANT;
      } else {
        // Word-final consonant (inherent schwa dropped naturally in Marathi)
        out += cDev;
      }
      continue;
    }

    const vow = matchPrefix(src, i, VOWELS_INDEPENDENT);
    if (vow) {
      const [vDev, vLen] = vow;
      out += vDev;
      i += vLen;
      continue;
    }

    out += src[i];
    i += 1;
  }

  return `${prefix}${out}${suffix}`;
}

/**
 * Transliterates completed Latin words in a string while keeping the user's
 * currently-typed word untouched until space/punctuation/blur.
 */
export function transliterateCompletedWords(value: string): string {
  // Match every token followed by whitespace or punctuation
  return value.replace(/([a-zA-Z]+)([\s,.;!?।]+)/g, (_full, word: string, sep: string) => {
    return `${transliterateWordToMarathi(word)}${sep}`;
  });
}

export function transliterateFullText(value: string): string {
  return value.replace(/([a-zA-Z]+)/g, (word) => transliterateWordToMarathi(word));
}

export async function aiTransliterateMarathi(text: string): Promise<string> {
  const trimmed = text.trim();
  if (!trimmed || !/[a-zA-Z]/.test(trimmed)) return text;
  try {
    const authHeaders = await getAuthJsonHeaders();
    const res = await fetch('/api/transliterate', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ text: trimmed }),
    });
    const ct = res.headers.get('content-type') || '';
    if (!res.ok || !ct.includes('application/json')) {
      return transliterateFullText(text);
    }
    const data = (await res.json()) as { text?: unknown };
    return typeof data.text === 'string' && data.text.trim() ? data.text.trim() : transliterateFullText(text);
  } catch {
    return transliterateFullText(text);
  }
}
