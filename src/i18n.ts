import type { FrameStyle, Language, MemoryCategory, MusicTrackId, SlideshowTransition } from './types';

export interface Translations {
  brandTagline: string;
  navGallery: string;
  navRefresh: string;
  navSlideshow: string;
  navNotes: string;
  navFriends: string;
  addMemoryBtn: string;
  heroTitle: string;
  heroSubline: string;
  heroDescription: string;
  startSlideshowBtn: string;
  openStudioBtn: string;
  statPhotos: string;
  statYears: string;
  statNotes: string;
  statFavorites: string;
  marqueeItems: string[];
  galleryTitle: string;
  gallerySubtitle: string;
  searchPlaceholder: string;
  favoritesOnly: string;
  mediaAll: string;
  mediaPhotos: string;
  mediaVideos: string;
  videoLabel: string;
  playVideo: string;
  viewGrid: string;
  viewTimeline: string;
  allMemoriesEmpty: string;
  resetFilters: string;
  categories: Record<MemoryCategory, string>;
  cardActions: {
    view: string;
    refresh: string;
    favorite: string;
    edit: string;
    delete: string;
  };
  uploadModal: {
    addTitle: string;
    editTitle: string;
    dropHint: string;
    dropSubhint: string;
    chooseFile: string;
    addMoreFiles: string;
    clearAll: string;
    photoSelected: string;
    changePhoto: string;
    selectedSummary: (photos: number, videos: number) => string;
    batchTitleHint: string;
    titleLabel: string;
    titlePlaceholder: string;
    yearLabel: string;
    categoryLabel: string;
    locationLabel: string;
    locationPlaceholder: string;
    friendsLabel: string;
    friendsPlaceholder: string;
    storyLabel: string;
    storyPlaceholder: string;
    saveBtn: string;
    saveBatchBtn: (count: number) => string;
    savingBtn: string;
    cancelBtn: string;
    validationImage: string;
    validationTitle: string;
    unsupportedSkipped: string;
  };
  studio: {
    title: string;
    subtitle: string;
    selectPhoto: string;
    compareLabel: string;
    before: string;
    after: string;
    presets: string;
    presetNames: Record<string, string>;
    adjustments: string;
    brightness: string;
    contrast: string;
    saturation: string;
    warmth: string;
    fade: string;
    vignette: string;
    grayscale: string;
    frames: string;
    frameNames: Record<FrameStyle, string>;
    resetBtn: string;
    saveChangesBtn: string;
    downloadBtn: string;
    savedToast: string;
    downloadedToast: string;
  };
  slideshow: {
    title: string;
    subtitle: string;
    play: string;
    pause: string;
    prev: string;
    next: string;
    shuffle: string;
    exit: string;
    durationLabel: string;
    transitionLabel: string;
    transitions: Record<SlideshowTransition, string>;
    musicLabel: string;
    tracks: Record<MusicTrackId, string>;
    volumeLabel: string;
    showCaptions: string;
    showGoldFrame: string;
    launchFullscreen: string;
    previewLabel: string;
    shortcutsHint: string;
  };
  notes: {
    title: string;
    subtitle: string;
    authorLabel: string;
    authorPlaceholder: string;
    batchLabel: string;
    batchPlaceholder: string;
    messageLabel: string;
    messagePlaceholder: string;
    addNoteBtn: string;
    deleteNote: string;
    emptyNotes: string;
    noteAddedToast: string;
  };
  lightbox: {
    close: string;
    friendsLabel: string;
    locationLabel: string;
    refreshPhoto: string;
    playFromHere: string;
    editMemory: string;
    deleteMemory: string;
  };
  confirmDelete: {
    title: string;
    body: string;
    confirm: string;
    cancel: string;
  };
  backup: {
    exportBtn: string;
    importBtn: string;
    exportedToast: string;
    importedToast: string;
    importError: string;
  };
  footerQuote: string;
  footerSub: string;
  footerLinks: {
    gallery: string;
    studio: string;
    slideshow: string;
    friends: string;
    notes: string;
  };
  friends: {
    title: string;
    subtitle: string;
    drivePrivacyNote: string;
    addTitle: string;
    editTitle: string;
    nameLabel: string;
    namePlaceholder: string;
    phoneLabel: string;
    phonePlaceholder: string;
    villageLabel: string;
    villagePlaceholder: string;
    locationLabel: string;
    locationPlaceholder: string;
    schoolLabel: string;
    schoolPlaceholder: string;
    hideMyPhoneLabel: string;
    saveBtn: string;
    updateBtn: string;
    cancelEditBtn: string;
    searchPlaceholder: string;
    importBtn: string;
    exportBtn: string;
    viewModeLabel: string;
    adminView: string;
    memberView: string;
    blockedView: string;
    callBtn: string;
    whatsappBtn: string;
    blockBtn: string;
    unblockBtn: string;
    canViewPhones: string;
    phonesHiddenForMember: string;
    blockedMemberNotice: string;
    hiddenPhoneLabel: string;
    emptyState: string;
    noResults: string;
    validationNameOrPhone: string;
    addedToast: string;
    updatedToast: string;
    deletedToast: string;
    importedToast: (count: number) => string;
    deleteConfirmTitle: string;
    deleteConfirmBody: string;
    statTotal: string;
    statVisible: string;
    statBlocked: string;
    importModalTitle: string;
    tabText: string;
    tabExcel: string;
    tabImage: string;
    textHint: string;
    textPlaceholder: string;
    parseBtn: string;
    excelHint: string;
    chooseExcelBtn: string;
    imageHint: string;
    chooseImageBtn: string;
    extractingLabel: string;
    previewTitle: (count: number) => string;
    importSelectedBtn: (count: number) => string;
    noRowsFound: string;
    closeBtn: string;
    removeRow: string;
  };
  approval: {
    queueTitle: string;
    queueSubtitle: string;
    requireToggle: string;
    pendingLabel: string;
    approvedLabel: string;
    rejectedLabel: string;
    approveBtn: string;
    approveAllBtn: string;
    rejectBtn: string;
    pendingTab: string;
    friendsType: string;
    memoriesType: string;
    notesType: string;
    submittedToast: string;
    approvedToast: string;
    rejectedToast: string;
    allApprovedToast: string;
    emptyQueue: string;
    viewPendingNotice: string;
  };
}

export const TRANSLATIONS: Record<Language, Translations> = {
  mr: {
    brandTagline: 'Memories That Last Forever',
    navGallery: 'गॅलरी',
    navRefresh: 'फोटो रिफ्रेश',
    navSlideshow: 'स्लाईडशो',
    navNotes: 'मैत्रीची पाने',
    navFriends: 'मित्र यादी',
    addMemoryBtn: 'आठवण जोडा',
    heroTitle: 'आठवणींचे क्षण... मैत्रीचा अनमोल ठेवा!',
    heroSubline: 'Magic Moment — शाळा, कॉलेज आणि मित्रांसोबतचे सोनेरी दिवस एकाच ठिकाणी जपा.',
    heroDescription:
      'जुने आणि नवे फोटो डिजिटाईज करा, सुंदर रंगसंगती व गोल्डन फ्रेम्सने त्यांना नवा उजाळा द्या आणि मधुर संगीतासह आठवणींचा स्लाईडशो अनुभवा.',
    startSlideshowBtn: 'संगीतासह स्लाईडशो सुरू करा',
    openStudioBtn: 'फोटो रिफ्रेश स्टुडिओ',
    statPhotos: 'जपलेले फोटो',
    statYears: 'सोनेरी वर्षे',
    statNotes: 'मैत्रीचे संदेश',
    statFavorites: 'आवडत्या आठवणी',
    marqueeItems: [
      'आठवणींचे क्षण',
      'मैत्रीचा अनमोल ठेवा',
      'Memories That Last Forever',
      'फोटो रिफ्रेश स्टुडिओ',
      'संगीतासह स्लाईडशो',
      'शाळेचे सोनेरी दिवस',
    ],
    galleryTitle: 'आठवणींची गॅलरी',
    gallerySubtitle: 'वर्गातील धमाल, सहली, सण-उत्सव आणि पुनर्मिलनाचे जिवंत क्षण.',
    searchPlaceholder: 'शीर्षक, मित्र किंवा वर्ष शोधा...',
    favoritesOnly: 'फक्त आवडते',
    mediaAll: 'सर्व',
    mediaPhotos: 'फोटो',
    mediaVideos: 'व्हिडिओ',
    videoLabel: 'व्हिडिओ',
    playVideo: 'व्हिडिओ पहा',
    viewGrid: 'गॅलरी व्ह्यू',
    viewTimeline: 'टाइमलाईन',
    allMemoriesEmpty: 'या शोधासाठी कोणत्याही आठवणी सापडल्या नाहीत.',
    resetFilters: 'फिल्टर काढा',
    categories: {
      all: 'सर्व आठवणी',
      classroom: 'वर्गातील दिवस',
      picnic: 'सहल व प्रवास',
      farewell: 'निरोप समारंभ',
      festivals: 'सण व उत्सव',
      reunion: 'पुनर्मिलन',
    },
    cardActions: {
      view: 'पहा',
      refresh: 'रिफ्रेश करा',
      favorite: 'आवडते',
      edit: 'संपादित करा',
      delete: 'हटवा',
    },
    uploadModal: {
      addTitle: 'अनेक फोटो व व्हिडिओ जोडा',
      editTitle: 'आठवण संपादित करा',
      dropHint: 'अनेक फोटो व व्हिडिओ येथे ड्रॅग करा किंवा निवडा',
      dropSubhint: 'JPG, PNG, WEBP, MP4, WEBM, MOV — एकाच वेळी कितीही फाईल्स तुमच्या डिव्हाइसवर सुरक्षित जतन होतात.',
      chooseFile: 'फोटो व व्हिडिओ निवडा',
      addMoreFiles: 'आणखी जोडा',
      clearAll: 'सर्व काढा',
      photoSelected: 'फाईल्स निवडल्या आहेत',
      changePhoto: 'फाईल बदला',
      selectedSummary: (photos, videos) =>
        [
          photos > 0 ? `${photos} फोटो` : '',
          videos > 0 ? `${videos} व्हिडिओ` : '',
        ]
          .filter(Boolean)
          .join(' · ') + ' निवडले',
      batchTitleHint: 'प्रत्येक फाईलचे नाव तुम्ही येथे बदलू शकता',
      titleLabel: 'आठवणीचे नाव',
      titlePlaceholder: 'उदा. वर्गाचा शेवटचा दिवस',
      yearLabel: 'वर्ष',
      categoryLabel: 'विभाग',
      locationLabel: 'ठिकाण',
      locationPlaceholder: 'उदा. महाबळेश्वर / कॉलेज कॅम्पस',
      friendsLabel: 'मित्रमंडळी (कॉमा देऊन लिहा)',
      friendsPlaceholder: 'उदा. अमित, स्नेहा, रोहन, प्रिया',
      storyLabel: 'या क्षणाची गोष्ट',
      storyPlaceholder: 'हा क्षण का खास आहे ते थोडक्यात लिहा...',
      saveBtn: 'आठवण जतन करा',
      saveBatchBtn: (count) => `सर्व ${count} आठवणी जतन करा`,
      savingBtn: 'जतन होत आहे...',
      cancelBtn: 'रद्द करा',
      validationImage: 'कृपया किमान एक फोटो किंवा व्हिडिओ निवडा.',
      validationTitle: 'कृपया आठवणीचे नाव लिहा.',
      unsupportedSkipped: 'काही असमर्थित फाईल्स वगळल्या गेल्या.',
    },
    studio: {
      title: 'फोटो रिफ्रेश आणि फ्रेम स्टुडिओ',
      subtitle: 'जुने, फिके फोटो उजळून काढा, आधी-नंतर तुलना पहा आणि रॉयल गोल्डन फ्रेमसह डाउनलोड करा.',
      selectPhoto: 'संपादनासाठी आठवण निवडा',
      compareLabel: 'आधी व नंतर तुलना',
      before: 'मूळ फोटो',
      after: 'रिफ्रेश केलेला',
      presets: 'तयार इफेक्ट्स',
      presetNames: {
        original: 'मूळ रंग',
        golden_hour: 'गोल्डन अवर',
        crisp_restore: 'स्पष्ट रिस्टोअर',
        royal_glow: 'रॉयल ग्लो',
        vintage_sepia: 'व्हिंटेज सेपिया',
        warm_film: 'वॉर्म फिल्म',
        classic_bw: 'ब्लॅक अँड व्हाईट',
      },
      adjustments: 'सूक्ष्म समायोजन',
      brightness: 'तेज (Brightness)',
      contrast: 'कॉन्ट्रास्ट',
      saturation: 'रंग गडदपणा',
      warmth: 'उबदारपणा',
      fade: 'सॉफ्ट फेड',
      vignette: 'व्हिनेट सावली',
      grayscale: 'ब्लॅक अँड व्हाईट',
      frames: 'फोटो फ्रेम',
      frameNames: {
        none: 'फ्रेम नाही',
        gold: 'गोल्डन बॉर्डर',
        royal: 'रॉयल पर्पल',
        polaroid: 'पोलरॉइड आठवण',
        antique: 'अँटीक फ्रेम',
      },
      resetBtn: 'मूळ स्थिती',
      saveChangesBtn: 'गॅलरीमध्ये सेव्ह करा',
      downloadBtn: 'फोटो डाउनलोड करा',
      savedToast: 'फोटोचे बदल गॅलरीत जतन झाले!',
      downloadedToast: 'रिफ्रेश केलेला फोटो डाउनलोड झाला!',
    },
    slideshow: {
      title: 'संगीतासह स्लाईडशो थिएटर',
      subtitle: 'मधुर पार्श्वसंगीत, गुळगुळीत अ‍ॅनिमेशन आणि गोल्डन फ्रेमसह तुमच्या सर्व आठवणी पुन्हा जगा.',
      play: 'सुरू करा',
      pause: 'थांबवा',
      prev: 'मागील',
      next: 'पुढील',
      shuffle: 'शफल',
      exit: 'बाहेर पडा',
      durationLabel: 'प्रत्येक स्लाईड वेळ',
      transitionLabel: 'बदलण्याची शैली',
      transitions: {
        crossfade: 'सॉफ्ट फेड',
        zoom: 'झूम मोशन',
        slide: 'स्लाईड इफेक्ट',
        soft: 'ड्रीमी ब्लर',
      },
      musicLabel: 'पार्श्वसंगीत',
      tracks: {
        golden_nostalgia: 'गोल्डन नॉस्टॅल्जिया (पियानो)',
        friendship_waltz: 'मैत्रीची धून (वॉल्त्झ)',
        evening_breeze: 'संध्याकाळची झुळूक',
        silent: 'संगीत बंद',
      },
      volumeLabel: 'आवाज',
      showCaptions: 'शीर्षक दाखवा',
      showGoldFrame: 'गोल्डन फ्रेम',
      launchFullscreen: 'फुलस्क्रीन स्लाईडशो उघडा',
      previewLabel: 'थेट पूर्वावलोकन',
      shortcutsHint: 'शॉर्टकट: Space (सुरू/थांबवा) · ← → (मागील/पुढील) · Esc (बाहेर पडा)',
    },
    notes: {
      title: 'मैत्रीची पाने',
      subtitle: 'वर्गातील मित्रांचे मनापासूनचे शब्द, किस्से आणि आठवणी येथे लिहून ठेवा.',
      authorLabel: 'तुमचे नाव',
      authorPlaceholder: 'उदा. सागर देसाई',
      batchLabel: 'बॅच / वर्ष',
      batchPlaceholder: 'उदा. बॅच २०१८',
      messageLabel: 'तुमचा संदेश',
      messagePlaceholder: 'एखादी गोड आठवण किंवा मित्रांसाठी शुभेच्छा लिहा...',
      addNoteBtn: 'संदेश जोडा',
      deleteNote: 'काढून टाका',
      emptyNotes: 'अजून कोणताही संदेश नाही. पहिला संदेश तुम्ही लिहा!',
      noteAddedToast: 'तुमचा संदेश मैत्रीच्या पानात जोडला गेला!',
    },
    lightbox: {
      close: 'बंद करा',
      friendsLabel: 'सोबतचे मित्र',
      locationLabel: 'ठिकाण',
      refreshPhoto: 'फोटो रिफ्रेश करा',
      playFromHere: 'इथून स्लाईडशो',
      editMemory: 'संपादित करा',
      deleteMemory: 'हटवा',
    },
    confirmDelete: {
      title: 'ही आठवण हटवायची का?',
      body: 'तुम्ही ही आठवण कायमची काढून टाकणार आहात. ही कृती पूर्ववत करता येणार नाही.',
      confirm: 'होय, हटवा',
      cancel: 'रद्द करा',
    },
    backup: {
      exportBtn: 'बॅकअप डाउनलोड',
      importBtn: 'बॅकअप इम्पोर्ट',
      exportedToast: 'आठवणींचा बॅकअप सेव्ह झाला!',
      importedToast: 'बॅकअप यशस्वीरित्या लोड झाला!',
      importError: 'बॅकअप फाईल वाचता आली नाही.',
    },
    footerQuote: 'आठवणी कधीच जुन्या होत नाहीत — त्या फक्त अधिक मौल्यवान होत जातात.',
    footerSub: 'Magic Moment · Memories That Last Forever',
    footerLinks: {
      gallery: 'गॅलरी',
      studio: 'फोटो रिफ्रेश',
      slideshow: 'स्लाईडशो',
      friends: 'मित्र यादी',
      notes: 'मैत्रीची पाने',
    },
    friends: {
      title: 'मित्र-मैत्रिणींची यादी',
      subtitle: 'सर्वांचे नाव, फोन नंबर, गाव आणि सध्याचे ठिकाण एकाच ठिकाणी शोधा, कॉल किंवा WhatsApp करा.',
      drivePrivacyNote: 'ही यादी तुमच्या Google Drive मधील Magic Moment फोल्डरमध्ये सुरक्षित जतन राहते.',
      addTitle: 'नवीन मित्र / मैत्रीण जोडा',
      editTitle: 'माहिती संपादित करा',
      nameLabel: 'पूर्ण नाव',
      namePlaceholder: 'उदा. सागर देसाई',
      phoneLabel: 'फोन नंबर',
      phonePlaceholder: 'उदा. 9876543210',
      villageLabel: 'गाव (मूळ गाव)',
      villagePlaceholder: 'उदा. इंचनाळ / गडहिंग्लज',
      locationLabel: 'सध्याचे ठिकाण',
      locationPlaceholder: 'उदा. पुणे / मुंबई / कोल्हापूर',
      schoolLabel: 'शाळा / बॅच (पर्यायी)',
      schoolPlaceholder: 'उदा. श्री गजानन विद्यामंदिर',
      hideMyPhoneLabel: 'माझा फोन नंबर इतरांपासून लपवा',
      saveBtn: 'यादीत जोडा',
      updateBtn: 'बदल सेव्ह करा',
      cancelEditBtn: 'रद्द करा',
      searchPlaceholder: 'नाव, फोन, गाव किंवा सध्याचे ठिकाण शोधा...',
      importBtn: 'यादी इम्पोर्ट करा',
      exportBtn: 'Excel डाउनलोड',
      viewModeLabel: 'व्ह्यू मोड',
      adminView: 'अ‍ॅडमिन व्ह्यू',
      memberView: 'सामान्य सदस्य व्ह्यू',
      blockedView: 'प्रतिबंधित सदस्य व्ह्यू',
      callBtn: 'कॉल',
      whatsappBtn: 'WhatsApp',
      blockBtn: 'ब्लॉक करा',
      unblockBtn: 'अनब्लॉक',
      canViewPhones: 'इतरांचे नंबर पाहू शकतात',
      phonesHiddenForMember: 'नंबर लपवलेले आहेत',
      blockedMemberNotice: 'या सदस्याला ब्लॉक केले आहे — यांना इतरांचे फोन नंबर दिसणार नाहीत.',
      hiddenPhoneLabel: 'नंबर लपवला आहे',
      emptyState: 'अजून कोणताही मित्र जोडलेला नाही. वरून नाव जोडा किंवा Text / Excel / फोटोवरून इम्पोर्ट करा.',
      noResults: 'या शोधासाठी कोणीही सापडले नाही.',
      validationNameOrPhone: 'कृपया किमान नाव किंवा फोन नंबर भरा.',
      addedToast: 'मित्र यादीत जोडला गेला!',
      updatedToast: 'माहिती अपडेट झाली!',
      deletedToast: 'नोंद काढून टाकली गेली.',
      importedToast: (count) => `${count} मित्र यादीत जोडले गेले!`,
      deleteConfirmTitle: 'ही नोंद हटवायची का?',
      deleteConfirmBody: 'ही माहिती मित्र यादीतून कायमची काढली जाईल.',
      statTotal: 'एकूण मित्र',
      statVisible: 'सक्रिय',
      statBlocked: 'ब्लॉक / मर्यादित',
      importModalTitle: 'मित्र यादी इम्पोर्ट करा (Text / Excel / फोटो)',
      tabText: 'Text पेस्ट',
      tabExcel: 'Excel / CSV',
      tabImage: 'फोटो अपलोड (OCR)',
      textHint: 'प्रत्येक ओळीत नाव, फोन, गाव, सध्याचे ठिकाण, शाळा (कॉमा किंवा Tab ने वेगळे) लिहा किंवा पेस्ट करा.',
      textPlaceholder: 'सागर देसाई, 9876543210, इंचनाळ, पुणे, गजानन विद्यामंदिर\nअमित पाटील, 9822001122, अत्याळ, मुंबई',
      parseBtn: 'यादी तयार करा',
      excelHint: '.xlsx, .xls किंवा .csv फाईल निवडा. मराठी/हिंदी/इंग्रजी कॉलम हेडर आपोआप ओळखले जातील.',
      chooseExcelBtn: 'Excel / CSV फाईल निवडा',
      imageHint: 'हाताने लिहिलेली यादी, प्रिंटेड टेबल किंवा WhatsApp स्क्रीनशॉट अपलोड करा — यातील नावे व नंबर आपोआप वाचले जातील.',
      chooseImageBtn: 'यादीचा फोटो निवडा',
      extractingLabel: 'फोटोमधून नावे व नंबर वाचले जात आहेत...',
      previewTitle: (count) => `प्रीव्ह्यू (${count} नोंदी) — जोडण्यापूर्वी तपासा व दुरुस्त करा`,
      importSelectedBtn: (count) => `सर्व ${count} नोंदी यादीत जोडा`,
      noRowsFound: 'कोणत्याही वैध नोंदी सापडल्या नाहीत. कृपया फॉरमॅट तपासा.',
      closeBtn: 'बंद करा',
      removeRow: 'काढा',
    },
    approval: {
      queueTitle: 'अ‍ॅडमिन मंजुरी यादी',
      queueSubtitle: 'नवीन जोडलेली माहिती, फोटो/व्हिडिओ आणि संदेश तुमच्या मंजुरीनंतरच इतरांना दिसतील.',
      requireToggle: 'अ‍ॅडमिन मंजुरी आवश्यक',
      pendingLabel: 'मंजुरीसाठी प्रलंबित',
      approvedLabel: 'मंजूर',
      rejectedLabel: 'नाकारले',
      approveBtn: 'मंजूर करा',
      approveAllBtn: 'सर्व मंजूर करा',
      rejectBtn: 'नाकारा',
      pendingTab: 'प्रलंबित',
      friendsType: 'मित्र नोंद',
      memoriesType: 'आठवण / फोटो',
      notesType: 'संदेश',
      submittedToast: 'माहिती जतन झाली — अ‍ॅडमिनच्या मंजुरीनंतर ती सर्वांना दिसेल!',
      approvedToast: 'माहिती मंजूर करून सर्वांसाठी जोडली गेली!',
      rejectedToast: 'नोंद नाकारण्यात आली.',
      allApprovedToast: 'सर्व प्रलंबित नोंदी मंजूर झाल्या!',
      emptyQueue: 'सध्या मंजुरीसाठी कोणतीही प्रलंबित नोंद नाही.',
      viewPendingNotice: 'नवीन जोडलेली माहिती अ‍ॅडमिनच्या मंजुरीनंतर येथे दिसेल.',
    },
  },
  hi: {
    brandTagline: 'Memories That Last Forever',
    navGallery: 'गैलरी',
    navRefresh: 'फोटो रिफ्रेश',
    navSlideshow: 'स्लाइडशो',
    navNotes: 'दोस्ती के पन्ने',
    navFriends: 'दोस्त सूची',
    addMemoryBtn: 'याद जोड़ें',
    heroTitle: 'यादों के पल... दोस्ती का अनमोल खजाना!',
    heroSubline: 'Magic Moment — स्कूल, कॉलेज और दोस्तों के सुनहरे दिन एक जगह सहेजें।',
    heroDescription:
      'पुरानी और नई तस्वीरों को डिजिटाइज़ करें, खूबसूरत रंगों व गोल्डन फ्रेम से निखारें और मधुर संगीत के साथ स्लाइडशो का आनंद लें।',
    startSlideshowBtn: 'संगीत के साथ स्लाइडशो देखें',
    openStudioBtn: 'फोटो रिफ्रेश स्टूडियो',
    statPhotos: 'सहेजी तस्वीरें',
    statYears: 'सुनहरे वर्ष',
    statNotes: 'दोस्ती के संदेश',
    statFavorites: 'पसंदीदा यादें',
    marqueeItems: [
      'यादों के पल',
      'दोस्ती का अनमोल खजाना',
      'Memories That Last Forever',
      'फोटो रिफ्रेश स्टूडियो',
      'संगीत के साथ स्लाइडशो',
      'क्लास के सुनहरे दिन',
    ],
    galleryTitle: 'यादों की गैलरी',
    gallerySubtitle: 'क्लास की मस्ती, सफर, त्योहार और पुनर्मिलन के जीते-जागते पल।',
    searchPlaceholder: 'शीर्षक, दोस्त या साल खोजें...',
    favoritesOnly: 'सिर्फ पसंदीदा',
    mediaAll: 'सभी',
    mediaPhotos: 'फोटो',
    mediaVideos: 'वीडियो',
    videoLabel: 'वीडियो',
    playVideo: 'वीडियो देखें',
    viewGrid: 'गैलरी व्यू',
    viewTimeline: 'टाइमलाइन',
    allMemoriesEmpty: 'इस खोज के लिए कोई याद नहीं मिली।',
    resetFilters: 'फ़िल्टर हटाएं',
    categories: {
      all: 'सभी यादें',
      classroom: 'क्लास के दिन',
      picnic: 'पिकनिक व सफर',
      farewell: 'विदाई समारोह',
      festivals: 'त्योहार व उत्सव',
      reunion: 'पुनर्मिलन',
    },
    cardActions: {
      view: 'देखें',
      refresh: 'रिफ्रेश करें',
      favorite: 'पसंदीदा',
      edit: 'बदलें',
      delete: 'हटाएं',
    },
    uploadModal: {
      addTitle: 'कई फोटो और वीडियो जोड़ें',
      editTitle: 'याद संपादित करें',
      dropHint: 'एक साथ कई फोटो व वीडियो यहाँ ड्रैग करें या चुनें',
      dropSubhint: 'JPG, PNG, WEBP, MP4, WEBM, MOV — सभी फ़ाइलें आपके डिवाइस पर सुरक्षित रहती हैं।',
      chooseFile: 'फोटो व वीडियो चुनें',
      addMoreFiles: 'और जोड़ें',
      clearAll: 'सभी हटाएं',
      photoSelected: 'फ़ाइलें चुन ली गई हैं',
      changePhoto: 'फ़ाइल बदलें',
      selectedSummary: (photos, videos) =>
        [
          photos > 0 ? `${photos} फोटो` : '',
          videos > 0 ? `${videos} वीडियो` : '',
        ]
          .filter(Boolean)
          .join(' · ') + ' चुने गए',
      batchTitleHint: 'आप हर फ़ाइल का नाम यहाँ बदल सकते हैं',
      titleLabel: 'याद का शीर्षक',
      titlePlaceholder: 'उदा. कॉलेज का आखिरी दिन',
      yearLabel: 'वर्ष',
      categoryLabel: 'श्रेणी',
      locationLabel: 'स्थान',
      locationPlaceholder: 'उदा. महाबलेश्वर / कॉलेज कैंपस',
      friendsLabel: 'दोस्त (कॉमा से अलग लिखें)',
      friendsPlaceholder: 'उदा. अमित, स्नेहा, रोहन, प्रिया',
      storyLabel: 'इस पल की कहानी',
      storyPlaceholder: 'यह पल क्यों खास है, यहाँ लिखें...',
      saveBtn: 'याद सहेजें',
      saveBatchBtn: (count) => `सभी ${count} यादें सहेजें`,
      savingBtn: 'सहेजा जा रहा है...',
      cancelBtn: 'रद्द करें',
      validationImage: 'कृपया कम से कम एक फोटो या वीडियो चुनें।',
      validationTitle: 'कृपया शीर्षक लिखें।',
      unsupportedSkipped: 'कुछ असमर्थित फ़ाइलें छोड़ दी गईं।',
    },
    studio: {
      title: 'फोटो रिफ्रेश और फ्रेम स्टूडियो',
      subtitle: 'पुरानी या हल्की तस्वीरों को निखारें, पहले-बाद की तुलना देखें और गोल्डन फ्रेम के साथ डाउनलोड करें।',
      selectPhoto: 'संपादन के लिए फोटो चुनें',
      compareLabel: 'पहले व बाद की तुलना',
      before: 'मूल फोटो',
      after: 'रिफ्रेश किया हुआ',
      presets: 'रेडी इफेक्ट्स',
      presetNames: {
        original: 'मूल रंग',
        golden_hour: 'गोल्डन आवर',
        crisp_restore: 'क्लियर रिस्टोर',
        royal_glow: 'रॉयल ग्लो',
        vintage_sepia: 'विंटेज सेपिया',
        warm_film: 'वॉर्म फिल्म',
        classic_bw: 'ब्लैक एंड व्हाइट',
      },
      adjustments: 'सूक्ष्म सेटिंग्स',
      brightness: 'रोशनी (Brightness)',
      contrast: 'कंट्रास्ट',
      saturation: 'रंग गहराई',
      warmth: 'वॉर्म टोन',
      fade: 'सॉफ्ट फेड',
      vignette: 'विनेट किनारा',
      grayscale: 'ब्लैक एंड व्हाइट',
      frames: 'फोटो फ्रेम',
      frameNames: {
        none: 'कोई फ्रेम नहीं',
        gold: 'गोल्डन बॉर्डर',
        royal: 'रॉयल पर्पल',
        polaroid: 'पोलरॉइड याद',
        antique: 'एंटीक फ्रेम',
      },
      resetBtn: 'रीसेट करें',
      saveChangesBtn: 'गैलरी में सहेजें',
      downloadBtn: 'फोटो डाउनलोड करें',
      savedToast: 'फोटो के बदलाव गैलरी में सहेजे गए!',
      downloadedToast: 'रिफ्रेश किया गया फोटो डाउनलोड हो गया!',
    },
    slideshow: {
      title: 'संगीत के साथ स्लाइडशो थिएटर',
      subtitle: 'मधुर संगीत, स्मूद एनिमेशन और गोल्डन फ्रेम के साथ अपनी यादों को फिर से जीएं।',
      play: 'चलाएं',
      pause: 'रोकें',
      prev: 'पिछला',
      next: 'अगला',
      shuffle: 'शफल',
      exit: 'बाहर जाएं',
      durationLabel: 'हर स्लाइड का समय',
      transitionLabel: 'ट्रांज़िशन शैली',
      transitions: {
        crossfade: 'सॉफ्ट फेड',
        zoom: 'ज़ूम मोशन',
        slide: 'स्लाइड इफेक्ट',
        soft: 'ड्रीमी ब्लर',
      },
      musicLabel: 'पार्श्वसंगीत',
      tracks: {
        golden_nostalgia: 'गोल्डन नॉस्टैल्जिया (पियानो)',
        friendship_waltz: 'दोस्ती की धुन (वॉल्त्ज़)',
        evening_breeze: 'शाम की हवा',
        silent: 'संगीत बंद',
      },
      volumeLabel: 'आवाज़',
      showCaptions: 'शीर्षक दिखाएं',
      showGoldFrame: 'गोल्डन फ्रेम',
      launchFullscreen: 'फुलस्क्रीन स्लाइडशो खोलें',
      previewLabel: 'लाइव प्रीव्यू',
      shortcutsHint: 'शॉर्टकट: Space (चलाएं/रोकें) · ← → (पिछला/अगला) · Esc (बाहर जाएं)',
    },
    notes: {
      title: 'दोस्ती के पन्ने',
      subtitle: 'क्लास के दोस्तों के दिल से लिखे शब्द, किस्से और शुभकामनाएं यहाँ सहेजें।',
      authorLabel: 'आपका नाम',
      authorPlaceholder: 'उदा. सागर देसाई',
      batchLabel: 'बैच / वर्ष',
      batchPlaceholder: 'उदा. बैच 2018',
      messageLabel: 'आपका संदेश',
      messagePlaceholder: 'कोई मीठी याद या दोस्तों के लिए संदेश लिखें...',
      addNoteBtn: 'संदेश जोड़ें',
      deleteNote: 'हटाएं',
      emptyNotes: 'अभी कोई संदेश नहीं है। पहला संदेश आप लिखें!',
      noteAddedToast: 'आपका संदेश जुड़ गया!',
    },
    lightbox: {
      close: 'बंद करें',
      friendsLabel: 'साथी दोस्त',
      locationLabel: 'स्थान',
      refreshPhoto: 'फोटो रिफ्रेश करें',
      playFromHere: 'यहाँ से स्लाइडशो',
      editMemory: 'संपादित करें',
      deleteMemory: 'हटाएं',
    },
    confirmDelete: {
      title: 'क्या यह याद हटानी है?',
      body: 'यह याद स्थायी रूप से हट जाएगी और इसे वापस नहीं लाया जा सकेगा।',
      confirm: 'हाँ, हटाएं',
      cancel: 'रद्द करें',
    },
    backup: {
      exportBtn: 'बैकअप डाउनलोड',
      importBtn: 'बैकअप इम्पोर्ट',
      exportedToast: 'यादों का बैकअप सेव हो गया!',
      importedToast: 'बैकअप सफलतापूर्वक लोड हो गया!',
      importError: 'बैकअप फ़ाइल पढ़ी नहीं जा सकी।',
    },
    footerQuote: 'यादें कभी पुरानी नहीं होतीं — वे बस और अनमोल होती जाती हैं।',
    footerSub: 'Magic Moment · Memories That Last Forever',
    footerLinks: {
      gallery: 'गैलरी',
      studio: 'फोटो रिफ्रेश',
      slideshow: 'स्लाइडशो',
      friends: 'दोस्त सूची',
      notes: 'दोस्ती के पन्ने',
    },
    friends: {
      title: 'मित्र-सहेली सूची',
      subtitle: 'सभी के नाम, फोन नंबर, गांव और वर्तमान स्थान एक जगह खोजें, कॉल या WhatsApp करें।',
      drivePrivacyNote: 'यह सूची आपके Google Drive के Magic Moment फ़ोल्डर में सुरक्षित रहती है।',
      addTitle: 'नया दोस्त जोड़ें',
      editTitle: 'जानकारी बदलें',
      nameLabel: 'पूरा नाम',
      namePlaceholder: 'उदा. सागर देसाई',
      phoneLabel: 'फोन नंबर',
      phonePlaceholder: 'उदा. 9876543210',
      villageLabel: 'गांव (मूल गांव)',
      villagePlaceholder: 'उदा. इंचनाल / गडहिंग्लज',
      locationLabel: 'वर्तमान स्थान',
      locationPlaceholder: 'उदा. पुणे / मुंबई / कोल्हापुर',
      schoolLabel: 'स्कूल / बैच (वैकल्पिक)',
      schoolPlaceholder: 'उदा. श्री गजानन विद्यामंदिर',
      hideMyPhoneLabel: 'मेरा फोन नंबर दूसरों से छुपाएं',
      saveBtn: 'सूची में जोड़ें',
      updateBtn: 'बदलाव सहेजें',
      cancelEditBtn: 'रद्द करें',
      searchPlaceholder: 'नाम, फोन, गांव या स्थान खोजें...',
      importBtn: 'सूची इम्पोर्ट करें',
      exportBtn: 'Excel डाउनलोड',
      viewModeLabel: 'व्यू मोड',
      adminView: 'एडमिन व्यू',
      memberView: 'सदस्य व्यू',
      blockedView: 'प्रतिबंधित व्यू',
      callBtn: 'कॉल',
      whatsappBtn: 'WhatsApp',
      blockBtn: 'ब्लॉक करें',
      unblockBtn: 'अनब्लॉक',
      canViewPhones: 'दूसरों के नंबर देख सकते हैं',
      phonesHiddenForMember: 'नंबर छुपे हुए हैं',
      blockedMemberNotice: 'यह सदस्य ब्लॉक है — इन्हें दूसरों के फोन नंबर नहीं दिखेंगे।',
      hiddenPhoneLabel: 'नंबर छुपा है',
      emptyState: 'अभी कोई दोस्त नहीं जोड़ा गया है। ऊपर से जोड़ें या Text / Excel / फोटो से इम्पोर्ट करें।',
      noResults: 'इस खोज में कोई नहीं मिला।',
      validationNameOrPhone: 'कृपया कम से कम नाम या फोन नंबर भरें।',
      addedToast: 'दोस्त सूची में जुड़ गया!',
      updatedToast: 'जानकारी अपडेट हो गई!',
      deletedToast: 'एंट्री हटा दी गई।',
      importedToast: (count) => `${count} दोस्त सूची में जोड़े गए!`,
      deleteConfirmTitle: 'क्या यह एंट्री हटानी है?',
      deleteConfirmBody: 'यह जानकारी दोस्त सूची से स्थायी रूप से हट जाएगी।',
      statTotal: 'कुल दोस्त',
      statVisible: 'सक्रिय',
      statBlocked: 'ब्लॉक / सीमित',
      importModalTitle: 'सूची इम्पोर्ट करें (Text / Excel / फोटो)',
      tabText: 'Text पेस्ट',
      tabExcel: 'Excel / CSV',
      tabImage: 'फोटो अपलोड (OCR)',
      textHint: 'हर पंक्ति में नाम, फोन, गांव, स्थान, स्कूल (कॉमा या Tab से अलग) लिखें या पेस्ट करें।',
      textPlaceholder: 'सागर देसाई, 9876543210, इंचनाल, पुणे\nअमित पाटिल, 9822001122, अत्याल, मुंबई',
      parseBtn: 'सूची तैयार करें',
      excelHint: '.xlsx, .xls या .csv फ़ाइल चुनें। मराठी/हिंदी/इंग्लिश हेडर अपने-आप पहचाने जाएंगे।',
      chooseExcelBtn: 'Excel / CSV फ़ाइल चुनें',
      imageHint: 'हाथ से लिखी सूची, प्रिंटेड टेबल या स्क्रीनशॉट अपलोड करें — नाम व नंबर अपने-आप पढ़े जाएंगे।',
      chooseImageBtn: 'सूची का फोटो चुनें',
      extractingLabel: 'फोटो से नाम व नंबर पढ़े जा रहे हैं...',
      previewTitle: (count) => `प्रीव्यू (${count} एंट्री) — जोड़ने से पहले जांच लें`,
      importSelectedBtn: (count) => `सभी ${count} एंट्री जोड़ें`,
      noRowsFound: 'कोई मान्य एंट्री नहीं मिली। कृपया फॉर्मेट जांचें।',
      closeBtn: 'बंद करें',
      removeRow: 'हटाएं',
    },
    approval: {
      queueTitle: 'एडमिन मंजूरी सूची',
      queueSubtitle: 'नई जोड़ी गई जानकारी, फोटो/वीडियो और संदेश आपकी मंजूरी के बाद ही दूसरों को दिखेंगे।',
      requireToggle: 'एडमिन मंजूरी ज़रूरी',
      pendingLabel: 'मंजूरी बाकी',
      approvedLabel: 'मंजूर',
      rejectedLabel: 'अस्वीकृत',
      approveBtn: 'मंजूर करें',
      approveAllBtn: 'सभी मंजूर करें',
      rejectBtn: 'अस्वीकार करें',
      pendingTab: 'बाकी',
      friendsType: 'दोस्त एंट्री',
      memoriesType: 'याद / फोटो',
      notesType: 'संदेश',
      submittedToast: 'जानकारी सेव हो गई — एडमिन की मंजूरी के बाद सबको दिखेगी!',
      approvedToast: 'जानकारी मंजूर करके जोड़ दी गई!',
      rejectedToast: 'एंट्री अस्वीकार की गई।',
      allApprovedToast: 'सभी लंबित एंट्री मंजूर हो गईं!',
      emptyQueue: 'अभी मंजूरी के लिए कोई लंबित एंट्री नहीं है।',
      viewPendingNotice: 'नई जोड़ी गई जानकारी एडमिन की मंजूरी के बाद यहाँ दिखेगी।',
    },
  },
  en: {
    brandTagline: 'Memories That Last Forever',
    navGallery: 'Gallery',
    navRefresh: 'Photo Studio',
    navSlideshow: 'Slideshow',
    navNotes: 'Friendship Wall',
    navFriends: 'Friends',
    addMemoryBtn: 'Add Memory',
    heroTitle: 'Moments of Memories, A Priceless Treasure of Friendship.',
    heroSubline: 'Magic Moment — Keep your golden school, college, and reunion chapters together.',
    heroDescription:
      'Digitize old and new photographs, refresh faded colors with royal golden frames, and relive every chapter through a musical slideshow.',
    startSlideshowBtn: 'Play Musical Slideshow',
    openStudioBtn: 'Open Refresh Studio',
    statPhotos: 'Saved Photos',
    statYears: 'Golden Years',
    statNotes: 'Friend Notes',
    statFavorites: 'Favorites',
    marqueeItems: [
      'Magic Moment',
      'Memories That Last Forever',
      'Photo Refresh Studio',
      'Musical Slideshow',
      'आठवणींचे क्षण',
      'मैत्रीचा अनमोल ठेवा',
    ],
    galleryTitle: 'Memory Gallery',
    gallerySubtitle: 'Classroom laughter, hilltop road trips, festive evenings, and reunions.',
    searchPlaceholder: 'Search by title, friend, or year...',
    favoritesOnly: 'Favorites',
    mediaAll: 'All',
    mediaPhotos: 'Photos',
    mediaVideos: 'Videos',
    videoLabel: 'Video',
    playVideo: 'Play Video',
    viewGrid: 'Grid View',
    viewTimeline: 'Timeline',
    allMemoriesEmpty: 'No memories match your current search.',
    resetFilters: 'Reset Filters',
    categories: {
      all: 'All Memories',
      classroom: 'Classroom Days',
      picnic: 'Trips & Picnics',
      farewell: 'Farewell',
      festivals: 'Festivals',
      reunion: 'Reunions',
    },
    cardActions: {
      view: 'View',
      refresh: 'Refresh',
      favorite: 'Favorite',
      edit: 'Edit',
      delete: 'Delete',
    },
    uploadModal: {
      addTitle: 'Upload Multiple Photos & Videos',
      editTitle: 'Edit Memory',
      dropHint: 'Drop multiple photos & videos here or browse',
      dropSubhint: 'JPG, PNG, WEBP, MP4, WEBM, MOV — Batch saved privately on your device.',
      chooseFile: 'Select Photos & Videos',
      addMoreFiles: 'Add More',
      clearAll: 'Clear All',
      photoSelected: 'Files ready',
      changePhoto: 'Change File',
      selectedSummary: (photos, videos) =>
        [
          photos > 0 ? `${photos} ${photos === 1 ? 'photo' : 'photos'}` : '',
          videos > 0 ? `${videos} ${videos === 1 ? 'video' : 'videos'}` : '',
        ]
          .filter(Boolean)
          .join(' · ') + ' selected',
      batchTitleHint: 'You can rename each item below before saving',
      titleLabel: 'Memory Title',
      titlePlaceholder: 'e.g. Last Day in Class',
      yearLabel: 'Year',
      categoryLabel: 'Category',
      locationLabel: 'Location',
      locationPlaceholder: 'e.g. Mahabaleshwar / Campus Courtyard',
      friendsLabel: 'Friends (comma separated)',
      friendsPlaceholder: 'e.g. Amit, Sneha, Rohan, Priya',
      storyLabel: 'Memory Story',
      storyPlaceholder: 'Write why this moment means so much...',
      saveBtn: 'Save Memory',
      saveBatchBtn: (count) => `Save All ${count} Memories`,
      savingBtn: 'Saving...',
      cancelBtn: 'Cancel',
      validationImage: 'Please select at least one photo or video.',
      validationTitle: 'Please enter a title for this memory.',
      unsupportedSkipped: 'Some unsupported files were skipped.',
    },
    studio: {
      title: 'Photo Refresh & Frame Studio',
      subtitle: 'Restore faded photos, compare before and after side-by-side, and export framed keepsakes.',
      selectPhoto: 'Choose a memory to refresh',
      compareLabel: 'Before & After Comparison',
      before: 'Original',
      after: 'Refreshed',
      presets: 'Color Presets',
      presetNames: {
        original: 'Original',
        golden_hour: 'Golden Hour',
        crisp_restore: 'Crisp Restore',
        royal_glow: 'Royal Glow',
        vintage_sepia: 'Vintage Sepia',
        warm_film: 'Warm Film',
        classic_bw: 'Classic B&W',
      },
      adjustments: 'Fine Adjustments',
      brightness: 'Brightness',
      contrast: 'Contrast',
      saturation: 'Saturation',
      warmth: 'Warmth',
      fade: 'Soft Fade',
      vignette: 'Vignette',
      grayscale: 'Black & White',
      frames: 'Keepsake Frame',
      frameNames: {
        none: 'No Frame',
        gold: 'Golden Border',
        royal: 'Royal Purple',
        polaroid: 'Polaroid',
        antique: 'Antique Frame',
      },
      resetBtn: 'Reset',
      saveChangesBtn: 'Save to Gallery',
      downloadBtn: 'Download Photo',
      savedToast: 'Refreshed look saved to your gallery.',
      downloadedToast: 'Enhanced photo downloaded.',
    },
    slideshow: {
      title: 'Musical Slideshow Theater',
      subtitle: 'Experience your photo archive with synthesized instrumental melodies and smooth cinema motion.',
      play: 'Play',
      pause: 'Pause',
      prev: 'Previous',
      next: 'Next',
      shuffle: 'Shuffle',
      exit: 'Exit',
      durationLabel: 'Slide Duration',
      transitionLabel: 'Transition Style',
      transitions: {
        crossfade: 'Crossfade',
        zoom: 'Zoom Motion',
        slide: 'Gentle Slide',
        soft: 'Soft Focus',
      },
      musicLabel: 'Background Music',
      tracks: {
        golden_nostalgia: 'Golden Nostalgia (Piano)',
        friendship_waltz: 'Friendship Waltz (Chimes)',
        evening_breeze: 'Evening Breeze (Pad)',
        silent: 'Silent',
      },
      volumeLabel: 'Volume',
      showCaptions: 'Show Captions',
      showGoldFrame: 'Golden Frame',
      launchFullscreen: 'Launch Fullscreen Slideshow',
      previewLabel: 'Live Preview',
      shortcutsHint: 'Shortcuts: Space (Play/Pause) · ← → (Navigate) · Esc (Close)',
    },
    notes: {
      title: 'Friendship Wall',
      subtitle: 'Leave a timeless note, inside joke, or blessing for the friends who shaped those years.',
      authorLabel: 'Your Name',
      authorPlaceholder: 'e.g. Sagar Desai',
      batchLabel: 'Batch / Year',
      batchPlaceholder: 'e.g. Class of 2018',
      messageLabel: 'Your Message',
      messagePlaceholder: 'Share a favorite memory or dedication...',
      addNoteBtn: 'Post Note',
      deleteNote: 'Remove',
      emptyNotes: 'No notes yet. Write the first dedication!',
      noteAddedToast: 'Note added to the Friendship Wall.',
    },
    lightbox: {
      close: 'Close',
      friendsLabel: 'Friends',
      locationLabel: 'Location',
      refreshPhoto: 'Refresh Photo',
      playFromHere: 'Slideshow Here',
      editMemory: 'Edit',
      deleteMemory: 'Delete',
    },
    confirmDelete: {
      title: 'Remove this memory?',
      body: 'This memory will be permanently removed from your local archive.',
      confirm: 'Delete',
      cancel: 'Cancel',
    },
    backup: {
      exportBtn: 'Export Backup',
      importBtn: 'Import Backup',
      exportedToast: 'Backup file downloaded.',
      importedToast: 'Backup imported successfully.',
      importError: 'Could not read that backup file.',
    },
    footerQuote: 'Memories never grow old — they only grow more precious with time.',
    footerSub: 'Magic Moment · Memories That Last Forever',
    footerLinks: {
      gallery: 'Gallery',
      studio: 'Photo Studio',
      slideshow: 'Slideshow',
      friends: 'Friends',
      notes: 'Friendship Wall',
    },
    friends: {
      title: 'Friends Directory',
      subtitle: 'Add classmates with phone numbers, hometown village, and current city — search and call or WhatsApp directly.',
      drivePrivacyNote: 'Saved in your Magic Moment folder on Google Drive.',
      addTitle: 'Add Friend',
      editTitle: 'Edit Friend',
      nameLabel: 'Full Name',
      namePlaceholder: 'e.g. Sagar Desai',
      phoneLabel: 'Phone Number',
      phonePlaceholder: 'e.g. 9876543210',
      villageLabel: 'Village / Hometown',
      villagePlaceholder: 'e.g. Inchnal / Gadhinglaj',
      locationLabel: 'Current Location',
      locationPlaceholder: 'e.g. Pune / Mumbai',
      schoolLabel: 'School / Batch (optional)',
      schoolPlaceholder: 'e.g. Shri Gajanan Vidyamandir',
      hideMyPhoneLabel: 'Hide my phone number from others',
      saveBtn: 'Add to Directory',
      updateBtn: 'Save Changes',
      cancelEditBtn: 'Cancel',
      searchPlaceholder: 'Search name, phone, village, or city...',
      importBtn: 'Bulk Import',
      exportBtn: 'Export Excel',
      viewModeLabel: 'Preview Mode',
      adminView: 'Admin View',
      memberView: 'Member View',
      blockedView: 'Restricted View',
      callBtn: 'Call',
      whatsappBtn: 'WhatsApp',
      blockBtn: 'Block',
      unblockBtn: 'Unblock',
      canViewPhones: 'Can view others’ numbers',
      phonesHiddenForMember: 'Numbers hidden',
      blockedMemberNotice: 'This member is blocked and cannot view other members’ phone numbers.',
      hiddenPhoneLabel: 'Number hidden',
      emptyState: 'No friends added yet. Use the form above or import from Text, Excel, or an image.',
      noResults: 'No friends match your search.',
      validationNameOrPhone: 'Please enter at least a name or phone number.',
      addedToast: 'Friend added to directory.',
      updatedToast: 'Friend details updated.',
      deletedToast: 'Entry removed from directory.',
      importedToast: (count) => `${count} friends added to directory.`,
      deleteConfirmTitle: 'Remove this friend?',
      deleteConfirmBody: 'This contact will be permanently removed from your directory.',
      statTotal: 'Total Friends',
      statVisible: 'Active',
      statBlocked: 'Blocked / Limited',
      importModalTitle: 'Import Friends (Text / Excel / Image)',
      tabText: 'Paste Text',
      tabExcel: 'Excel / CSV',
      tabImage: 'Image OCR',
      textHint: 'One entry per line: Name, Phone, Village, Current Location, School (comma or tab separated).',
      textPlaceholder: 'Sagar Desai, 9876543210, Inchnal, Pune, Gajanan Vidyamandir\nAmit Patil, 9822001122, Atyal, Mumbai',
      parseBtn: 'Preview Rows',
      excelHint: 'Upload an .xlsx, .xls, or .csv file. Marathi, Hindi, and English headers are detected automatically.',
      chooseExcelBtn: 'Choose Excel / CSV',
      imageHint: 'Upload a photo of a handwritten list, printed table, or screenshot — rows will be extracted automatically.',
      chooseImageBtn: 'Choose List Photo',
      extractingLabel: 'Reading names and phone numbers from photo...',
      previewTitle: (count) => `Preview (${count} rows) — review or edit before adding`,
      importSelectedBtn: (count) => `Add All ${count} Friends`,
      noRowsFound: 'No valid rows found. Please check the format and try again.',
      closeBtn: 'Close',
      removeRow: 'Remove',
    },
    approval: {
      queueTitle: 'Admin Approval Queue',
      queueSubtitle: 'New friends, photos/videos, and notes stay hidden from members until you approve them.',
      requireToggle: 'Require admin approval',
      pendingLabel: 'Pending approval',
      approvedLabel: 'Approved',
      rejectedLabel: 'Rejected',
      approveBtn: 'Approve',
      approveAllBtn: 'Approve All',
      rejectBtn: 'Reject',
      pendingTab: 'Pending',
      friendsType: 'Friend',
      memoriesType: 'Memory',
      notesType: 'Note',
      submittedToast: 'Submitted! It will appear for everyone after admin approval.',
      approvedToast: 'Approved and published to everyone.',
      rejectedToast: 'Entry rejected.',
      allApprovedToast: 'All pending entries approved.',
      emptyQueue: 'Nothing waiting for approval right now.',
      viewPendingNotice: 'Newly added items appear here once approved by the admin.',
    },
  },
};
