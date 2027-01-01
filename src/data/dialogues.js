/**
 * Funny Hyderabadi/Telugu + English branching story graph for THE LAST AUTO.
 * Evolves from hilarious "AURA RIZZ" comedy-flirting into eerie horror & a playable 3D forest RUN escape!
 */
export const CHAPTERS = [
  { id: 1, title: 'CHAPTER I', subtitle: 'THE PICKUP — HYDERABAD, 11:30 PM' },
  { id: 2, title: 'CHAPTER II', subtitle: 'MAXIMUM AURA FLIRTING' },
  { id: 3, title: 'CHAPTER III', subtitle: 'SOMETHING IS WRONG' },
  { id: 4, title: 'CHAPTER IV', subtitle: 'THE WRONG TURN' },
  { id: 5, title: 'CHAPTER V', subtitle: 'THE REAL FACE' },
];

export const DIALOGUE_NODES = {
  // ─── CHAPTER 1: THE PICKUP (COMEDY + CHARM) ─────────────────────────────────
  ch1_greet: {
    chapter: 1,
    speaker: 'AUTO ANNA',
    mood: 'AURA: 999+',
    avatar: 'charm',
    te: '"Madam ekkuandi! Uber cancelled, Ola sleeping, Rapido crying... kaani ee yellow Ferrari ready ga undi! Hop in!"',
    en: 'Madam hop in! Uber cancelled, Ola is sleeping, Rapido is crying... but this yellow Ferrari is ready!',
    scene: { speed: 6.5, forestBlend: 0, stareBlend: 0, horrorBlend: 0, flicker: 0 },
    choices: [
      {
        text: 'Yellow Ferrari aa? AC ekkada undi sir?',
        auraTag: 'SAVAGE ROAST +1',
        effects: { trust: 2, driverInterest: 2, aura: 15 },
        memory: { openingVibe: 'roast' },
        next: 'ch1_reply_roast',
      },
      {
        text: 'Haha, full Josh lo unnaru! Jubilee Hills checkpost please.',
        auraTag: 'VIBE MATCH +10',
        effects: { trust: 2, driverInterest: 3, aura: 25 },
        memory: { openingVibe: 'friendly' },
        next: 'ch1_reply_friendly',
      },
      {
        text: 'Just drive fast anna, I am already tired.',
        auraTag: 'COLD REPLY',
        effects: { suspicion: 1, playerAwareness: 1, aura: -10 },
        memory: { openingVibe: 'guarded' },
        next: 'ch1_reply_guarded',
      },
    ],
  },

  ch1_reply_roast: {
    chapter: 1,
    speaker: 'AUTO ANNA',
    mood: 'NATURAL AC MODE',
    avatar: 'charm',
    te: '"AC? Madam ee open windows choodandi... 360-degree Varsham AC! Extra charge ledhu, free hair styling kooda!"',
    en: "AC? Madam look at these open windows... 360-degree monsoon AC! Zero extra charge, plus free hair styling!",
    sfx: 'horn',
    next: 'ch2_flirt_1',
  },

  ch1_reply_friendly: {
    chapter: 1,
    speaker: 'AUTO ANNA',
    mood: 'ADJUSTS SUNGLASSES',
    avatar: 'charm',
    te: '"Abba, aa smile chusthe naa petrol tank automatic ga full ayipoyindi! Sit tight madam... VIP ride start!"',
    en: "Whoa, one look at that smile and my petrol tank refilled itself! Sit tight madam... VIP ride begins!",
    sfx: 'horn',
    next: 'ch2_flirt_1',
  },

  ch1_reply_guarded: {
    chapter: 1,
    speaker: 'AUTO ANNA',
    mood: 'PLAYFUL SIGH',
    avatar: 'charm',
    te: '"Ayyo boss lady mood! Sare sare, quiet driver mode ON... (kaani maximum 20 seconds matrame aagatadi)."',
    en: "Ohhh, boss lady mood! Okay okay, quiet driver mode ON... (though it lasts max 20 seconds).",
    next: 'ch2_flirt_1',
  },

  // ─── CHAPTER 2: MAXIMUM AURA FLIRTING ────────────────────────────────────────
  ch2_flirt_1: {
    chapter: 2,
    speaker: 'AUTO ANNA',
    mood: 'RIZZ OVERLOAD',
    avatar: 'charm',
    te: '"Madam, okka genuine question... meeku police complaint rastara? Endukante meeru aa smile tho traffic mottham block chesesaru!"',
    en: "Madam, one genuine question... should I file a police complaint? Because that smile just blocked the whole traffic!",
    scene: { speed: 9.2, forestBlend: 0, stareBlend: 0.08, horrorBlend: 0, flicker: 0 },
    choices: [
      {
        text: 'Bro, aa dialogue WhatsApp forwards nunchi dobbesara?',
        auraTag: 'EMOTIONAL DAMAGE 💀',
        effects: { playerAwareness: 1, driverInterest: 2, aura: -15 },
        memory: { flirt1: 'tease' },
        next: 'ch2_flirt_2_tease',
      },
      {
        text: 'Smooth! Auto kakapothe hero ayyevaremo!',
        auraTag: '+1000 AURA 😎',
        effects: { trust: 2, driverInterest: 4, aura: 35 },
        memory: { flirt1: 'flirtback' },
        next: 'ch2_flirt_2_flirt',
      },
      {
        text: 'Do you practice these lines on every girl at midnight?',
        auraTag: 'SUSPICION +2',
        effects: { suspicion: 2, playerAwareness: 2, aura: -5 },
        memory: { flirt1: 'suspicious' },
        next: 'ch2_flirt_2_sus',
      },
      {
        text: 'Just look at the road! Meter 47 already says HIRED?!',
        auraTag: 'EAGLE EYES 🔍',
        effects: { suspicion: 2, escapeOpportunity: 1, playerAwareness: 2 },
        memory: { flirt1: 'meter' },
        next: 'ch2_flirt_2_cold',
      },
    ],
  },

  ch2_flirt_2_tease: {
    chapter: 2,
    speaker: 'AUTO ANNA',
    mood: 'FAKE HURT',
    avatar: 'charm',
    te: '"Ouch! Direct heart ki tagilindi madam! Sare WhatsApp kadhu, original poetry: Biryani hot, rain is cool... coffee ki vasthe I\'ll act like a gentleman fool!"',
    en: "Ouch! Straight to the heart! Fine, original poetry: Biryani is hot, rain is cool... come for coffee and I'll play the fool!",
    next: 'ch2_boyfriend',
  },

  ch2_flirt_2_flirt: {
    chapter: 2,
    speaker: 'AUTO ANNA',
    mood: 'FLOATING IN AIR',
    avatar: 'charm',
    te: '"Oreyyy hero anta! Tollywood directors call chesthe kooda pick cheyanu madam... mee ride e naa blockbuster! Instagram ID isthara, selfie teeskundham?"',
    en: "Hero?! Even if Tollywood directors call, I won't pick up... your ride is my blockbuster! Drop your Insta ID?",
    next: 'ch2_boyfriend',
  },

  ch2_flirt_2_sus: {
    chapter: 2,
    speaker: 'AUTO ANNA',
    mood: 'WEIRDLY QUIET',
    avatar: 'charm',
    te: '"Prathi girl tho? Ledhu madam... nenu 46 rides drive chesa. Chala mandhi silent ga... ekkuva sepu matladakunda... poyaru."',
    en: "Every girl? No madam... I've driven 46 rides. Most of them stayed very quiet... and disappeared early.",
    scene: { stareBlend: 0.28, glitch: 0.14 },
    next: 'ch2_boyfriend',
  },

  ch2_flirt_2_cold: {
    chapter: 2,
    speaker: 'AUTO ANNA',
    mood: 'STILL SMILING',
    avatar: 'charm',
    te: '"47? Adi rupees kaadhu madam... adhi naa lucky number. (Beat) Meere naa 47th biryani... I mean, passenger! Haha typo in tongue!"',
    en: "47? That's not rupees, madam... that's my lucky number. You're my 47th biryani—I mean, passenger! Haha slip of the tongue!",
    scene: { stareBlend: 0.30, glitch: 0.18 },
    sfx: 'sting_low',
    next: 'ch2_boyfriend',
  },

  ch2_boyfriend: {
    chapter: 2,
    speaker: 'AUTO ANNA',
    mood: 'CASUAL... TOO CASUAL',
    avatar: 'charm',
    te: '"Inthaki ee midnight lo okkathi velthunnaru... mee boyfriend ki telusa? Leka nenu drop chesaka call chesi update isthara?"',
    en: "By the way, out alone at midnight... does your boyfriend know? Or will you call someone once I drop you?",
    scene: { speed: 10.2, forestBlend: 0.08, stareBlend: 0.24, horrorBlend: 0.06, flicker: 0.16 },
    choices: [
      {
        text: 'Yes! My brother is a SI in police & tracking my live GPS.',
        auraTag: 'SMART BLUFF +2',
        effects: { playerAwareness: 2, escapeOpportunity: 2, suspicion: 1 },
        memory: { toldAlone: false },
        next: 'ch2_reply_tracked',
      },
      {
        text: 'No boyfriend, I live alone. Why, applying for the job?',
        auraTag: 'BOLD +500 AURA',
        effects: { driverInterest: 4, trust: 2, aura: 25 },
        memory: { toldAlone: true },
        next: 'ch2_reply_alone',
      },
      {
        text: 'Stop joking — why did you call me "47th biryani"?!',
        auraTag: 'ALERT +3',
        effects: { suspicion: 3, playerAwareness: 3, escapeOpportunity: 1 },
        memory: { toldAlone: 'calledOut' },
        next: 'ch2_reply_refused',
      },
    ],
  },

  ch2_reply_tracked: {
    chapter: 2,
    speaker: 'AUTO ANNA',
    mood: 'GLASSES SLIP',
    avatar: 'charm',
    te: '"Police brother aa? Super madam... naa fan page lo police kooda unnaru. Kaani ee road lo phone signal kuda bhayapaduthundi."',
    en: "Police brother? Super madam... even police fear the signal dead-zone on this shortcut road.",
    scene: { flicker: 0.30, stareBlend: 0.42, glitch: 0.22 },
    sfx: 'phone_nosig',
    next: 'ch3_shift_1',
  },

  ch2_reply_alone: {
    chapter: 2,
    speaker: 'AUTO ANNA',
    mood: 'HUGE SMILE',
    avatar: 'charm',
    te: '"Applying for the job? Haha madam... selected already! Live alone anta... ante eeroju evaru miss cheyaru annamata."',
    en: "Applying for the job? Haha... consider me hired! Living alone... means nobody will even notice tonight.",
    scene: { stareBlend: 0.45 },
    sfx: 'sting_low',
    next: 'ch3_shift_1',
  },

  ch2_reply_refused: {
    chapter: 2,
    speaker: 'AUTO ANNA',
    mood: 'LAUGHTER STOPS',
    avatar: 'stare',
    te: '"Comedy chesa madam, chill... kaani aa street choodandi. Biryani shops anni close ayipoyayi... naaku mathram inka aakali thaggaledhu."',
    en: "Just joking madam, chill... though look at the street. Every biryani shop is closed... and I'm still starving.",
    scene: { flicker: 0.42, stareBlend: 0.58, glitch: 0.28 },
    sfx: 'sting_low',
    next: 'ch3_shift_1',
  },

  // ─── CHAPTER 3: SOMETHING IS WRONG ───────────────────────────────────────────
  ch3_shift_1: {
    chapter: 3,
    speaker: 'AUTO ANNA',
    mood: 'AURA GLITCHING...',
    avatar: 'stare',
    te: (mem) =>
      mem.toldAlone === true
        ? '"Intlo evaru leru annaru kada... ghosts ante nammakam unda? Or monsters who still wear maroon shirts?"'
        : '"Okka manishi kooda ledu road meedha. Madam... meeku ghosts ante bhayam aa, leka hungry smile ante bhayam aa?"',
    en: (mem) =>
      mem.toldAlone === true
        ? "Nobody's waiting at home, right? Do you believe in ghosts... or monsters who wear cool maroon shirts?"
        : "Not a single soul on this road. Madam... are you more scared of ghosts, or a hungry smile?",
    scene: { speed: 11.4, forestBlend: 0.28, stareBlend: 0.72, horrorBlend: 0.22, flicker: 0.58, mirrorDesync: 0.5 },
    sfx: 'sting_low',
    choices: [
      {
        text: 'Stop the comedy! Why aren\'t your sunglasses in the mirror?!',
        auraTag: 'MIRROR GLITCH!',
        effects: { playerAwareness: 3, suspicion: 3 },
        memory: { noticedMirror: true },
        next: 'ch3_mirror_glitch',
      },
      {
        text: 'Bro chill, if you try anything I know karate + chappal!',
        auraTag: 'CHAPPAL POWER 🩴',
        effects: { trust: 1, escapeOpportunity: 2, playerAwareness: 1, aura: 10 },
        memory: { chappal: true },
        next: 'ch3_shift_2',
      },
      {
        text: 'Stop the auto right now! I\'m getting out!',
        auraTag: 'ESCAPE +2',
        effects: { suspicion: 3, escapeOpportunity: 2 },
        memory: { askedStopEarly: true },
        next: 'ch3_refuse_stop',
      },
      {
        text: 'Wait... why is Google Maps showing Ananthagiri Forest?!',
        auraTag: 'WRONG ROUTE',
        effects: { playerAwareness: 2, clues: 1, escapeOpportunity: 1 },
        memory: { noticedRoute: true },
        next: 'ch3_shift_2',
      },
    ],
  },

  ch3_mirror_glitch: {
    chapter: 3,
    speaker: 'AUTO ANNA',
    mood: 'MIRROR DESYNC',
    avatar: 'stare',
    te: '"Sunglasses ikkade unnayandi... maybe mirror naa asalu teeth chupisthundemo."',
    en: "My sunglasses are right here... maybe the mirror is showing you my real teeth.",
    scene: { stareBlend: 0.94, horrorBlend: 0.38, glitch: 0.65, mirrorDesync: 0.9 },
    sfx: 'sting_mid',
    next: 'ch3_shift_2',
  },

  ch3_refuse_stop: {
    chapter: 3,
    speaker: 'AUTO ANNA',
    mood: 'VOICE DROPS LOWER',
    avatar: 'stare',
    te: '"Ikkada aapalenu madam... ee raatri dhari naaku chala ishtam. Seat belt ledu kada, gattiga pattuko!"',
    en: "Can't stop here madam... I love this dark stretch. No seatbelts, so hold on tight!",
    scene: { stareBlend: 0.85, horrorBlend: 0.32, flicker: 0.65, glitch: 0.3 },
    sfx: 'sting_low',
    next: 'ch3_shift_2',
  },

  ch3_shift_2: {
    chapter: 3,
    speaker: 'AUTO ANNA',
    mood: 'SMILE LASTS TOO LONG',
    avatar: 'stare',
    te: (mem) =>
      mem.chappal
        ? '"Karate + chappal aa? Cute! Kaani madam... nenu manishini kaakapothe em chestharu? Dinner time lo snacks matladakudadhu!"'
        : '"Okka last flirting line madam... you look good enough to eat. Literally."',
    en: (mem) =>
      mem.chappal
        ? "Karate and slippers? Cute! Though what if I'm not even human? Snacks shouldn't talk at dinner time!"
        : "One last flirting line, madam... you look good enough to eat. Literally.",
    scene: { speed: 12.8, forestBlend: 0.56, stareBlend: 0.92, horrorBlend: 0.44, flicker: 0.78, mirrorDesync: 0.7 },
    choices: [
      {
        text: '[Grab the torn note behind the partition quietly]',
        effects: { playerAwareness: 3, clues: 1, escapeOpportunity: 2 },
        revealClue: 'note',
        next: 'ch4_forest_enter',
      },
      {
        text: 'Laugh nervously to keep him calm & prep the door latch.',
        effects: { trust: 2, escapeOpportunity: 3 },
        memory: { playedAlong: true },
        next: 'ch4_forest_enter',
      },
      {
        text: 'JUMP OUT NOW WHILE HE SLOWS FOR THE TURN! [RUN CHASE]',
        auraTag: 'RUN!! 🏃‍♀️',
        effects: { escapeOpportunity: 2 },
        action: 'start_chase',
      },
      {
        text: 'Call him out: "Your plate is TS 09 UB 0047 — stop now!"',
        effects: { playerAwareness: 2, clues: 1, suspicion: 3 },
        next: 'ch4_forest_enter',
      },
    ],
  },

  // ─── CHAPTER 4: THE WRONG TURN ───────────────────────────────────────────────
  ch4_forest_enter: {
    chapter: 4,
    speaker: 'AUTO ANNA',
    mood: 'NO MORE JOKES',
    avatar: 'stare',
    te: '"Ananthagiri forest road idhi. Signal zero. Help zero. Flirting 100% done... ipudu actual hunger start."',
    en: "Ananthagiri forest road. Signal zero. Help zero. Flirting 100% finished... now the real hunger begins.",
    scene: { speed: 12.2, forestBlend: 0.94, stareBlend: 0.96, horrorBlend: 0.62, flicker: 0.92, mirrorDesync: 0.85 },
    sfx: 'sting_mid',
    choices: [
      {
        text: '🏃‍♀️ KICK THE SIDE LATCH & RUN INTO THE FOREST!',
        effects: { escapeOpportunity: 2 },
        action: 'start_chase',
      },
      {
        text: '📱 [Check Phone & try calling Emergency 100]',
        effects: { playerAwareness: 2, clues: 1, escapeOpportunity: 1 },
        openPhone: true,
        next: 'ch4_mid',
      },
      {
        text: '🚪 [Slide the door bolt quietly so you can bolt]',
        effects: { escapeOpportunity: 3, playerAwareness: 1 },
        sfx: 'latch',
        next: 'ch4_mid',
      },
      {
        text: 'Wait & confront him: "Who were the 46 before me?"',
        effects: { playerAwareness: 3, clues: 1, suspicion: 3 },
        memory: { askedAbout46: true },
        next: 'ch4_mid',
      },
    ],
  },

  ch4_mid: {
    chapter: 4,
    speaker: 'AUTO ANNA',
    mood: 'ENGINE STALLING',
    avatar: 'horror',
    te: (mem) =>
      mem.askedAbout46
        ? '"46? Valle naa midnight snacks madam. Nuvvu 47... most talkative one so far!"'
        : '"No network. Dark trees. And my mouth... feels wider tonight, doesn\'t it?"',
    en: (mem) =>
      mem.askedAbout46
        ? '46? They were my midnight snacks, madam. You are 47... easily the funniest one yet.'
        : "No network. Dark trees. And my mouth... feels wider tonight, doesn't it?",
    scene: { speed: 2.0, forestBlend: 1.0, stareBlend: 1.0, horrorBlend: 0.82, flicker: 1.0, glitch: 0.5, mirrorDesync: 1.0 },
    sfx: 'latch',
    next: 'ch5_reveal',
  },

  // ─── CHAPTER 5: THE REAL FACE ────────────────────────────────────────────────
  ch5_reveal: {
    chapter: 5,
    speaker: 'AUTO ANNA',
    mood: 'HUNGRY • NOT HUMAN',
    avatar: 'horror',
    creepyVoice: true,
    te: '"Auto aagipoyindi madam! Parigettali ante parigettu... kaani naa noru chala peddadi. Ready aa?"',
    en: "The auto stopped, madam! Run if you want to run... but my mouth opens wider than you think. Ready?",
    scene: {
      speed: 0,
      engineRunning: false,
      forestBlend: 1.0,
      stareBlend: 1.0,
      horrorBlend: 1.0,
      flicker: 1.0,
      glitch: 0.88,
      driverTurnAround: 1.0,
      mirrorDesync: 1.0,
      headlightIntensity: 0.55,
    },
    sfx: 'sting_high',
    choices: [
      {
        text: '🏃‍♀️ RUN & ESCAPE! (Sprint to the highway — playable chase!)',
        effects: { escapeOpportunity: 2 },
        action: 'start_chase',
      },
      {
        text: '🔥 SHATTER HIS MASK: "TS 09 UB 0047 — NO. 47 ENDS TONIGHT!"',
        effects: { playerAwareness: 2 },
        action: 'ending_secret_attempt',
      },
      {
        text: '😱 Freeze & beg him to take you home...',
        effects: { trust: 1 },
        action: 'ending_trapped_mouth',
      },
      {
        text: '😴 Close eyes & whisper "This is just a bad dream..."',
        effects: { trust: 2 },
        action: 'ending_loop_attempt',
      },
    ],
  },
};
