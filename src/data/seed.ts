import { DEFAULT_ADJUSTMENTS, type FriendshipNote, type MemoryItem, type PhotoAdjustments } from '../types';

export const HERO_IMAGE = '/src/assets/images/hero_friendship_golden_1797927474822.jpg';

export const PRESETS: Array<{ id: string; values: Omit<PhotoAdjustments, 'presetId'> }> = [
  { id: 'original', values: { brightness: 100, contrast: 100, saturation: 100, warmth: 0, fade: 0, vignette: 0, grayscale: 0 } },
  { id: 'golden_hour', values: { brightness: 108, contrast: 108, saturation: 118, warmth: 24, fade: 4, vignette: 20, grayscale: 0 } },
  { id: 'crisp_restore', values: { brightness: 110, contrast: 122, saturation: 112, warmth: 6, fade: 0, vignette: 8, grayscale: 0 } },
  { id: 'royal_glow', values: { brightness: 105, contrast: 115, saturation: 120, warmth: 12, fade: 6, vignette: 36, grayscale: 0 } },
  { id: 'vintage_sepia', values: { brightness: 104, contrast: 96, saturation: 72, warmth: 58, fade: 18, vignette: 32, grayscale: 0 } },
  { id: 'warm_film', values: { brightness: 103, contrast: 106, saturation: 92, warmth: 18, fade: 14, vignette: 24, grayscale: 0 } },
  { id: 'classic_bw', values: { brightness: 104, contrast: 122, saturation: 0, warmth: 0, fade: 8, vignette: 28, grayscale: 100 } },
];

export const SEED_MEMORIES: MemoryItem[] = [
  {
    id: 'mem-farewell-golden',
    title: {
      mr: 'निरोपाची सोनेरी संध्याकाळ',
      hi: 'विदाई की सुनहरी शाम',
      en: 'Golden Evening of Farewell',
    },
    story: {
      mr: 'कॉलेजच्या प्रांगणात मावळत्या सूर्याच्या साक्षीने घेतलेले शेवटचे ग्रुप हास्य. त्या संध्याकाळी प्रत्येकजण थोडा भावुक आणि खूप आनंदी होता.',
      hi: 'कॉलेज के आँगन में ढलते सूरज के साथ आखिरी ग्रुप हँसी। उस शाम हर कोई थोड़ा भावुक और बहुत खुश था।',
      en: 'One last burst of laughter across the courtyard terrace as sunset painted our farewell evening in gold and deep plum.',
    },
    year: '2018',
    location: {
      mr: 'मुख्य कॅम्पस व्हरांडा',
      hi: 'मुख्य कैंपस बरामदा',
      en: 'Main Courtyard Terrace',
    },
    category: 'farewell',
    friends: ['Ananya', 'Rohan', 'Priya', 'Siddharth', 'Meera', 'Amit'],
    imageSrc: '/src/assets/images/hero_friendship_golden_1797927474822.jpg',
    isFavorite: true,
    frame: 'gold',
    adjustments: { ...DEFAULT_ADJUSTMENTS, presetId: 'golden_hour', brightness: 104, contrast: 106, saturation: 108, warmth: 10 },
    createdAt: 1700000500000,
  },
  {
    id: 'mem-classroom-bell',
    title: {
      mr: 'वर्गातील सोनेरी दुपार',
      hi: 'क्लास की सुनहरी दोपहर',
      en: 'Sunlit Classroom Afternoon',
    },
    story: {
      mr: 'ती लाकडी बाकं, मधल्या सुट्टीची घंटा, शाईच्या बाटल्या आणि शेवटच्या बाकावरच्या गप्पा — हे दिवस कधीच विसरता येणार नाहीत.',
      hi: 'वे लकड़ी की बेंच, आधी छुट्टी की घंटी, स्याही की दवात और आखिरी बेंच की बातें — ये दिन कभी नहीं भुलाए जा सकते।',
      en: 'Worn wooden benches, afternoon sunbeams through tall windows, and whispered jokes before the brass bell rang for break.',
    },
    year: '2015',
    location: {
      mr: 'वर्ग १०वी - अ',
      hi: 'कक्षा 10वीं - अ',
      en: 'Room 10-A',
    },
    category: 'classroom',
    friends: ['Sagar', 'Sneha', 'Omkar', 'Pooja', 'Nikhil'],
    imageSrc: '/src/assets/images/memory_classroom_days_1797927475245.jpg',
    isFavorite: true,
    frame: 'none',
    adjustments: { ...DEFAULT_ADJUSTMENTS },
    createdAt: 1700000400000,
  },
  {
    id: 'mem-picnic-hills',
    title: {
      mr: 'सह्याद्रीतील पहाट व गरम चहा',
      hi: 'सह्याद्री की सुबह और गरम चाय',
      en: 'Misty Hills & Morning Chai',
    },
    story: {
      mr: 'पहाटे चार वाजता उठून डोंगरावर पोहोचलो तेव्हा धुक्याने आच्छादलेल्या दऱ्या आणि थर्मस मधला चहा आयुष्यभराची आठवण बनून गेला.',
      hi: 'सुबह चार बजे उठकर पहाड़ी पर पहुँचे तो धुंध से ढकी वादियाँ और थर्मस की चाय ज़िंदगी भर की याद बन गई।',
      en: 'After an early climb into the Western Ghats, steaming steel cups of tea overlooking golden mist turned into our favorite trip story.',
    },
    year: '2017',
    location: {
      mr: 'महाबळेश्वर, महाराष्ट्र',
      hi: 'महाबलेश्वर, महाराष्ट्र',
      en: 'Western Ghats, Maharashtra',
    },
    category: 'picnic',
    friends: ['Rohan', 'Tanvi', 'Kunal', 'Akshay'],
    imageSrc: '/src/assets/images/memory_picnic_hills_1797927475282.jpg',
    isFavorite: false,
    frame: 'none',
    adjustments: { ...DEFAULT_ADJUSTMENTS },
    createdAt: 1700000300000,
  },
  {
    id: 'mem-festival-diyas',
    title: {
      mr: 'स्नेहसंमेलनाची दीपमाळ',
      hi: 'उत्सव की दीपमाला',
      en: 'Courtyard of Golden Lamps',
    },
    story: {
      mr: 'दिवाळी आणि सांस्कृतिक उत्सवाच्या त्या रात्री संपूर्ण प्रांगण पणत्यांच्या प्रकाशाने आणि मित्रांच्या गाण्यांनी उजळून निघाले होते.',
      hi: 'दिवाली और सांस्कृतिक उत्सव की उस रात पूरा आँगन दीयों की रोशनी और दोस्तों के गीतों से जगमगा उठा था।',
      en: 'Rows of brass diyas, marigold petals, and twilight indigo skies framed the night our whole batch sang together.',
    },
    year: '2019',
    location: {
      mr: 'सांस्कृतिक प्रांगण',
      hi: 'सांस्कृतिक आँगन',
      en: 'Heritage Courtyard',
    },
    category: 'festivals',
    friends: ['Aishwarya', 'Pranav', 'Neha', 'Vikram'],
    imageSrc: '/src/assets/images/memory_festival_lights_1797927473758.jpg',
    isFavorite: true,
    frame: 'antique',
    adjustments: { ...DEFAULT_ADJUSTMENTS },
    createdAt: 1700000200000,
  },
  {
    id: 'mem-reunion-chai',
    title: {
      mr: 'पुनर्मिलनाची रात्र',
      hi: 'पुनर्मिलन की रात',
      en: 'Lantern-Lit Reunion Night',
    },
    story: {
      mr: 'कितीही वर्षांनी भेटलो तरी मैत्री तीच राहते. कंदील, कुल्हड चहा आणि न संपणारे जुने किस्से — जणू काळ थांबला होता.',
      hi: 'कितने भी सालों बाद मिलें, दोस्ती वही रहती है। लालटेन, कुल्हड़ चाय और न खत्म होने वाले पुराने किस्से — मानो वक्त थम गया हो।',
      en: 'Years passed and cities changed, yet the very first cup of masala chai under warm garden lanterns brought every old joke straight back.',
    },
    year: '2024',
    location: {
      mr: 'पुणे गार्डन मीटअप',
      hi: 'पुणे गार्डन मीटअप',
      en: 'Pune Garden Meetup',
    },
    category: 'reunion',
    friends: ['Shruti', 'Harsh', 'Mrunal', 'Aditya', 'Riya'],
    imageSrc: '/src/assets/images/memory_reunion_dinner_1797927475825.jpg',
    isFavorite: true,
    frame: 'none',
    adjustments: { ...DEFAULT_ADJUSTMENTS },
    createdAt: 1700000100000,
  },
];

export const SEED_NOTES: FriendshipNote[] = [
  {
    id: 'note-1',
    author: 'समीर कुलकर्णी',
    batch: 'Batch 2018',
    message: {
      mr: 'आपल्या वर्गाच्या त्या गप्पा आणि मधल्या सुट्टीतील डबे अजूनही खूप आठवतात. मैत्री अशीच कायम राहो!',
      hi: 'हमारी क्लास की वे बातें और लंच ब्रेक के टिफिन आज भी बहुत याद आते हैं। दोस्ती यूँ ही बनी रहे!',
      en: 'Still miss our classroom laughter and shared tiffin boxes during lunch break. May this bond stay forever!',
    },
    createdAt: 1700000300000,
  },
  {
    id: 'note-2',
    author: 'स्नेहा पाटील',
    batch: 'Batch 2018',
    message: {
      mr: 'फोटो जुने होतात, पण त्यामागच्या आठवणी प्रत्येक वेळी नवी ऊर्जा देतात. पुन्हा एकदा भेटूया सगळे!',
      hi: 'तस्वीरें पुरानी हो जाती हैं, पर उनके पीछे की यादें हर बार नई मुस्कान देती हैं। फिर से मिलते हैं सब!',
      en: 'Photos fade with years, yet the warmth inside them feels brand new every single time we look back.',
    },
    createdAt: 1700000200000,
  },
  {
    id: 'note-3',
    author: 'रोहन जाधव',
    batch: 'Batch 2017',
    message: {
      mr: 'महाबळेश्वरची ती सहल आणि पहाटेचा चहा — पुन्हा त्याच मित्रांसोबत जगायला आवडेल.',
      hi: 'महाबलेश्वर की वह ट्रिप और सुबह की चाय — फिर से उन्हीं दोस्तों के साथ जीना चाहूँगा।',
      en: 'That misty sunrise trip and hot chai in the hills remains the best weekend of my life.',
    },
    createdAt: 1700000100000,
  },
];
