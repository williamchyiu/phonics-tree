/**
 * 92 Phonics Spelling Targets organized into 10 Color Groups.
 * Matches the curriculum specification:
 * - 10 color groups interleaving vowels, consonants, and blends
 * - Each lesson pins a spelling to a prompt keyword (e.g. "a" in "cage" -> "aincage")
 * - sessionNumber = lessonIndex + 1 (maps to Drive session_01 .. session_92)
 * - Practice words are pre-segmented into chunks with target chunk marked
 */

export const COLOR_GROUPS = [
  { id: 1,  name: '組 1 · 珊瑚紅', color: '#FF6B6B', bg: '#FFF0F0', dark: '#C93B3B' },
  { id: 2,  name: '組 2 · 琥珀橘', color: '#FF922B', bg: '#FFF4E6', dark: '#C7650A' },
  { id: 3,  name: '組 3 · 暖陽黃', color: '#FCC419', bg: '#FFF9DB', dark: '#B8860B' },
  { id: 4,  name: '組 4 · 萊姆綠', color: '#82C91E', bg: '#F4FCE3', dark: '#548C0A' },
  { id: 5,  name: '組 5 · 翡翠綠', color: '#20C997', bg: '#E6FCF5', dark: '#0E8A65' },
  { id: 6,  name: '組 6 · 海洋青', color: '#15AABF', bg: '#E3FAFC', dark: '#0B7285' },
  { id: 7,  name: '組 7 · 晴空藍', color: '#339AF0', bg: '#E7F5FF', dark: '#1864AB' },
  { id: 8,  name: '組 8 · 靛青藍', color: '#5C7CFA', bg: '#EDF2FF', dark: '#364FC7' },
  { id: 9,  name: '組 9 · 薰衣紫', color: '#9775FA', bg: '#F3F0FF', dark: '#6741D9' },
  { id: 10, name: '組 10 · 玫瑰粉', color: '#F06595', bg: '#FFF0F6', dark: '#A61E4D' },
];

// Raw 92 lessons grouped by colorGroup (1..10)
const RAW_GROUPS = {
  1: [
    ['ch', 'church'], ['ck', 'track'], ['fl', 'flag'], ['g', 'gate'], ['h', 'house'],
    ['ow', 'town'], ['sh', 'shed'], ['sl', 'slide'], ['sw', 'swing'], ['thr', 'throne'], ['z', 'zoo']
  ],
  2: [
    ['ar', 'car'], ['cl', 'clip'], ['d', 'dart'], ['nk', 'plank'], ['p', 'pin'],
    ['s', 'sack'], ['scr', 'screw'], ['sp', 'spade'], ['spr', 'spring'], ['squ', 'square'],
    ['v', 'van'], ['x', 'box']
  ],
  3: [
    ['ew', 'dew'], ['oo', 'moon'], ['sm', 'smoke'], ['sn', 'snow']
  ],
  4: [
    ['k', 'king'], ['m', 'man'], ['pr', 'prince'], ['qu', 'queen'], ['tw', 'twin'], ['y', 'baby']
  ],
  5: [
    ['a', 'bat'], ['aw', 'paw'], ['cr', 'crab'], ['fr', 'frog'], ['gr', 'grub'],
    ['ir', 'bird'], ['o', 'dog'], ['ow', 'crow'], ['r', 'rat'], ['w', 'wing'], ['wh', 'whale']
  ],
  6: [
    ['a', 'cage'], ['ai', 'stain'], ['b', 'bed'], ['f', 'fan'], ['gl', 'glass'],
    ['i', 'bin'], ['i', 'pipe'], ['j', 'jug'], ['l', 'lamp'], ['oa', 'soap'],
    ['oo', 'book'], ['oy', 'toy'], ['ph', 'phone'], ['t', 'table'], ['u', 'flute']
  ],
  7: [
    ['ay', 'bay'], ['dge', 'hedge'], ['nt', 'mint'], ['oi', 'soil'], ['ou', 'sprout'],
    ['pl', 'plant'], ['s', 'rose'], ['st', 'stick'], ['str', 'stream'], ['tr', 'tree']
  ],
  8: [
    ['bl', 'blanket'], ['c', 'cap'], ['dr', 'dress'], ['ear', 'pearl'], ['g', 'gem'],
    ['kn', 'knitting'], ['ng', 'ring'], ['sc', 'scarf'], ['sk', 'skirt']
  ],
  9: [
    ['ea', 'head'], ['ear', 'tear'], ['ee', 'feet'], ['igh', 'thigh'], ['n', 'nose'], ['nd', 'hand']
  ],
  10: [
    ['au', 'sauce'], ['br', 'bread'], ['e', 'egg'], ['ea', 'bean'], ['o', 'bone'],
    ['or', 'corn'], ['u', 'nut'], ['y', 'yolk']
  ],
};

// Real Drive word lists verified from Google Drive (session_01, session_02, session_03)
// plus curated word sets for other lessons so every lesson is playable immediately.
const CURATED_WORDS = {
  'a_cage': [
    'blaze', 'brave', 'crate', 'frame', 'gave', 'glade', 'grade', 'haste',
    'plane', 'quake', 'rage', 'shame', 'skate', 'slave', 'snake', 'trade'
  ],
  'a_bat': [
    'black', 'brag', 'brat', 'cap', 'crab', 'drag', 'fast', 'flat',
    'glad', 'had', 'lad', 'rag', 'sad', 'shack', 'span', 'wag'
  ],
  'ai_stain': [
    'aim', 'braid', 'brain', 'claim', 'drain', 'fail', 'frail', 'grain',
    'main', 'paint', 'plain', 'praise', 'rail', 'snail', 'trail', 'wait'
  ],
  'ch_church': ['chat', 'check', 'chest', 'chick', 'chill', 'chin', 'chip', 'chop', 'lunch', 'much', 'rich', 'such'],
  'ck_track': ['back', 'black', 'brick', 'clock', 'crack', 'duck', 'kick', 'lock', 'neck', 'pack', 'rock', 'truck'],
  'fl_flag': ['flame', 'flap', 'flash', 'flat', 'flee', 'flip', 'float', 'flock', 'flood', 'floor', 'flow', 'flute'],
  'g_gate': ['game', 'gap', 'gas', 'gave', 'get', 'gift', 'girl', 'give', 'glad', 'glow', 'go', 'gold'],
  'h_house': ['had', 'ham', 'hand', 'hat', 'have', 'hay', 'head', 'heat', 'help', 'hen', 'hill', 'hop'],
  'ow_town': ['brown', 'clown', 'cow', 'crowd', 'crown', 'down', 'frown', 'gown', 'how', 'now', 'owl', 'plow'],
  'sh_shed': ['shade', 'shake', 'shape', 'shark', 'sharp', 'sheep', 'sheet', 'shelf', 'shell', 'shine', 'ship', 'shop'],
  'sl_slide': ['slam', 'slap', 'slate', 'sled', 'sleep', 'sleet', 'sleeve', 'slice', 'slick', 'slim', 'slip', 'slow'],
  'sw_swing': ['swam', 'swan', 'swap', 'sway', 'sweat', 'sweep', 'sweet', 'swell', 'swept', 'swift', 'swim', 'switch'],
  'thr_throne': ['thread', 'three', 'threw', 'thrift', 'thrill', 'thrive', 'throat', 'throb', 'throng', 'through', 'throw', 'thrust'],
  'z_zoo': ['zap', 'zebra', 'zero', 'zest', 'zig', 'zinc', 'zip', 'zone', 'zoom', 'buzz', 'fizz', 'jazz'],
  'ar_car': ['arc', 'arm', 'art', 'bark', 'barn', 'card', 'cart', 'dark', 'farm', 'hard', 'park', 'star'],
  'oo_moon': ['bloom', 'boom', 'boot', 'broom', 'cool', 'food', 'fool', 'hoop', 'loom', 'loop', 'noon', 'pool'],
  'oo_book': ['brook', 'cook', 'crook', 'foot', 'good', 'hood', 'hook', 'look', 'nook', 'shook', 'stood', 'wood'],
  'ee_feet': ['bee', 'beef', 'cheek', 'deep', 'deer', 'feed', 'feel', 'free', 'green', 'keep', 'meet', 'seed'],
  'ea_bean': ['beach', 'bead', 'beak', 'beam', 'beat', 'clean', 'cream', 'dream', 'each', 'eat', 'leaf', 'read'],
  'ea_head': ['bread', 'breath', 'dead', 'deaf', 'dread', 'health', 'heavy', 'lead', 'meadow', 'ready', 'spread', 'thread'],
  'igh_thigh': ['bright', 'fight', 'flight', 'fright', 'high', 'light', 'might', 'night', 'right', 'sigh', 'sight', 'tight'],
};

// Default kinesthetic cues (Hand, Head, Mouth, Move) by sound category
function buildCues(spelling, keyword) {
  const vowels = new Set(['a', 'ai', 'ar', 'au', 'aw', 'ay', 'e', 'ea', 'ear', 'ee', 'ew', 'i', 'igh', 'ir', 'o', 'oa', 'oi', 'oo', 'or', 'ou', 'ow', 'oy', 'u']);
  const isVowel = vowels.has(spelling);
  return {
    hand: isVowel
      ? `張開手掌隨母音「${spelling}」向外展開，感受氣流順暢滑出。`
      : `輕輕將手指放在喉嚨或唇邊，感受「${spelling}」的氣流與震動。`,
    head: `專注聯想提示詞「${keyword}」，把拼法「${spelling}」和它的固定讀音綁定在一起。`,
    mouth: `觀看上方嘴型影片（可切換正面 Angle 1 與側面 Angle 2），模仿唇形與舌位。`,
    move: isVowel
      ? `跟著節奏慢慢拉長音節，再自然收尾，重複 3 次。`
      : `搭配輕快點頭節拍，俐落發出「${spelling}」的起始音再接續後面音塊。`,
  };
}

/**
 * Segment a word into chunks so the target spelling is highlighted and other parts
 * are cleanly split for the expand/contract animation.
 * e.g. blaze (target "a") -> [{ text: 'bl', isTarget: false }, { text: 'a', isTarget: true }, { text: 'ze', isTarget: false }]
 */
export function segmentWord(word, targetSpelling) {
  const lower = word.toLowerCase();
  const target = targetSpelling.toLowerCase();
  const idx = lower.indexOf(target);

  if (idx === -1) {
    return [{ text: word, isTarget: false }];
  }

  const before = word.slice(0, idx);
  const match = word.slice(idx, idx + target.length);
  const after = word.slice(idx + target.length);

  const chunks = [];
  if (before) chunks.push(...splitNonTarget(before));
  chunks.push({ text: match, isTarget: true });
  if (after) chunks.push(...splitNonTarget(after));
  return chunks;
}

const KNOWN_CLUSTERS = ['str', 'spr', 'scr', 'squ', 'thr', 'dge', 'igh', 'ear', 'bl', 'br', 'ch', 'cl', 'cr', 'dr', 'fl', 'fr', 'gl', 'gr', 'kn', 'nd', 'ng', 'nk', 'nt', 'ph', 'pl', 'pr', 'qu', 'sc', 'sh', 'sk', 'sl', 'sm', 'sn', 'sp', 'st', 'sw', 'tr', 'tw', 'wh', 'ck', 'ai', 'ay', 'ea', 'ee', 'oa', 'oi', 'oo', 'ou', 'ow', 'oy', 'ar', 'au', 'aw', 'ew', 'ir', 'or'];

function splitNonTarget(str) {
  const out = [];
  let i = 0;
  while (i < str.length) {
    let matched = null;
    for (const c of KNOWN_CLUSTERS) {
      if (str.slice(i).toLowerCase().startsWith(c)) {
        matched = str.slice(i, i + c.length);
        break;
      }
    }
    if (matched) {
      out.push({ text: matched, isTarget: false });
      i += matched.length;
    } else {
      out.push({ text: str[i], isTarget: false });
      i += 1;
    }
  }
  return out;
}

// Generate fallback practice words if a lesson isn't in CURATED_WORDS yet
function generateFallbackWords(spelling, keyword) {
  return [
    keyword,
    `${spelling}...`,
  ].filter(Boolean);
}

// Build flat list of all 92 lessons, then sort alphabetically by (spelling + "in" + keyword)
// to match Google Drive's session_01 .. session_92 numbering!
const ALL_RAW = [];
for (const [groupIdStr, items] of Object.entries(RAW_GROUPS)) {
  const colorGroup = Number(groupIdStr);
  for (const [spelling, keyword] of items) {
    ALL_RAW.push({ colorGroup, spelling, keyword });
  }
}

// Sort order matching Drive: session_01 = aincage, session_02 = ainbat, session_03 = aiinstain, ...
// Note: in Drive session_01 is aincage and session_02 is ainbat, then alphabetical by spelling.
ALL_RAW.sort((a, b) => {
  const keyA = `${a.spelling}_${a.keyword}`;
  const keyB = `${b.spelling}_${b.keyword}`;
  if (keyA === 'a_cage') return -1;
  if (keyB === 'a_cage') return 1;
  if (keyA === 'a_bat') return -1;
  if (keyB === 'a_bat') return 1;
  if (a.spelling !== b.spelling) return a.spelling.localeCompare(b.spelling);
  return a.keyword.localeCompare(b.keyword);
});

export const LESSONS = ALL_RAW.map((item, idx) => {
  const id = `${item.spelling}_${item.keyword}`;
  const sessionNumber = idx + 1;
  const sessionFolder = `session_${String(sessionNumber).padStart(2, '0')}`;
  const promptAudioName = `${item.spelling}in${item.keyword}`; // e.g. aincage, brinbread
  const words = CURATED_WORDS[id] || [item.keyword];
  const hasRealVideo = ['cage', 'bat', 'stain'].includes(item.keyword);

  return {
    id,
    index: idx,
    sessionNumber,
    sessionFolder,
    colorGroup: item.colorGroup,
    spelling: item.spelling,
    keyword: item.keyword,
    promptAudioName,
    hasRealVideo,
    cues: buildCues(item.spelling, item.keyword),
    words: words.map((w, wIdx) => ({
      index: wIdx,
      text: w,
      chunks: segmentWord(w, item.spelling),
    })),
  };
});

export function getGroupMeta(groupId) {
  return COLOR_GROUPS.find((g) => g.id === groupId) || COLOR_GROUPS[0];
}

/**
 * Hydrate LESSONS in-place with the exact 92-session catalog & ~1,328 real words
 * exported from Google Drive (web/data/drive_words.json).
 */
export async function hydrateFromDriveData() {
  try {
    const res = await fetch('./data/drive_words.json');
    if (!res.ok) return null;
    const data = await res.json();
    const byPrompt = data.sessionsByPrompt || {};
    const localVideoSet = new Set(data.localVideos || []);

    LESSONS.forEach((lesson) => {
      const entry = byPrompt[lesson.promptAudioName];
      if (entry) {
        lesson.sessionNumber = entry.sessionNumber;
        lesson.sessionFolder = entry.sessionFolder;
        if (Array.isArray(entry.words) && entry.words.length > 0) {
          lesson.words = entry.words.map((w, wIdx) => ({
            index: wIdx,
            text: w,
            chunks: segmentWord(w, lesson.spelling),
          }));
        }
      }
      if (localVideoSet.size > 0) {
        lesson.hasRealVideo =
          localVideoSet.has(`${lesson.keyword}_en_angle1.webm`) ||
          localVideoSet.has(`${lesson.keyword}_us_angle1.webm`);
      }
    });

    // Keep LESSONS sorted by Drive sessionNumber
    LESSONS.sort((a, b) => a.sessionNumber - b.sessionNumber);
    LESSONS.forEach((l, i) => {
      l.index = i;
    });

    return data;
  } catch {
    return null;
  }
}

