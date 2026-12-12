import { COLOR_GROUPS, LESSONS, getGroupMeta, hydrateFromDriveData } from './data/curriculum.js';

const STORAGE_KEY = 'phonics_tree_state_v1';

// -------------------- State --------------------
function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function createInitialState() {
  const lessonsState = {};
  LESSONS.forEach((lesson, idx) => {
    const initiallyUnlocked =
      idx < 3 || ['a_cage', 'a_bat', 'ai_stain', 'ch_church'].includes(lesson.id);
    lessonsState[lesson.id] = {
      recognition: 0,       // 0..100
      wrongCount: 0,
      currentWordIndex: 0,
      unlocked: initiallyUnlocked,
      completed: false,
      unknownWords: [],     // array of word indices
    };
  });
  return {
    useAmericanEnglish: false, // British is default
    unlockAllDemo: false,
    seenIntro: false,
    dailyDate: todayStr(),
    dailyCompletedIds: [],
    lessons: lessonsState,
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw);
    const base = createInitialState();
    const merged = {
      ...base,
      ...parsed,
      lessons: { ...base.lessons, ...(parsed.lessons || {}) },
    };
    if (merged.dailyDate !== todayStr()) {
      merged.dailyDate = todayStr();
      merged.dailyCompletedIds = [];
    }
    return merged;
  } catch {
    return createInitialState();
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

const state = loadState();

// Active session runtime state
let activeFilterGroup = 0; // 0 = all
let currentLesson = null;
let currentStage = 'prompt'; // 'prompt' | 'practice'
let videoAngle = 1; // 1 | 2
let videoSlowMo = false;
let activeCue = 'hand';
let isWordExpanded = false;
let reviewUnknownOnly = false;
let activeWordList = [];
let activeWordPos = 0;

// Microphone recording state
let mediaRecorder = null;
let audioChunks = [];
let recordedAudioUrl = null;
let isRecording = false;
let detectedVoice = false;
let micStream = null;
let micAnalyser = null;
let micRafId = null;

// -------------------- Web Audio UI SFX --------------------
let audioCtx = null;
function getAudioCtx() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

function playTone(freqStart, freqEnd, duration = 0.14, type = 'sine', gainVal = 0.12) {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(freqEnd, ctx.currentTime + duration);
  gain.gain.setValueAtTime(gainVal, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + duration);
}

// ui_word_expand / ui_word_contract
function sfxWordExpand() {
  playTone(340, 560, 0.14, 'triangle', 0.14);
}

function sfxWordContract() {
  playTone(540, 320, 0.14, 'triangle', 0.14);
}

function sfxCelebration(isGrand = false) {
  const notes = isGrand
    ? [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5]
    : [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, i) => {
    setTimeout(() => playTone(n, n * 1.01, 0.22, 'triangle', 0.16), i * 110);
  });
}

// -------------------- Speech & Audio Playback --------------------
const activeAudioEl = new Audio();

async function playLessonAudio(lesson, fileBaseName, spokenFallbackText) {
  const accentFolder = state.useAmericanEnglish ? 'us' : 'uk';
  const localUrl = `./assets/audio/${accentFolder}/${lesson.sessionFolder}/${fileBaseName}.ogg`;

  try {
    const res = await fetch(localUrl, { method: 'HEAD' });
    if (res.ok) {
      activeAudioEl.src = localUrl;
      await activeAudioEl.play();
      return;
    }
  } catch {
    // Fallback to Web Speech API
  }

  speakWithTTS(spokenFallbackText);
}

function speakWithTTS(text) {
  if (!('speechSynthesis' in window)) {
    showToast('此瀏覽器不支援語音合成');
    return;
  }
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  const lang = state.useAmericanEnglish ? 'en-US' : 'en-GB';
  utter.lang = lang;
  utter.rate = 0.88;

  const voices = window.speechSynthesis.getVoices();
  const preferred =
    voices.find((v) => v.lang === lang && /Google|Natural|Daniel|Samantha|Karen/i.test(v.name)) ||
    voices.find((v) => v.lang.startsWith(lang));
  if (preferred) utter.voice = preferred;

  window.speechSynthesis.speak(utter);
}

// -------------------- Toast --------------------
let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2400);
}

// -------------------- DOM References --------------------
const sceneIntro = document.getElementById('sceneIntro');
const sceneTree = document.getElementById('sceneTree');
const sceneLearning = document.getElementById('sceneLearning');

const btnUK = document.getElementById('btnUK');
const btnUS = document.getElementById('btnUS');
const toggleUnlockAll = document.getElementById('toggleUnlockAll');
const dailyDots = document.getElementById('dailyDots');
const dailyCountText = document.getElementById('dailyCountText');

// -------------------- Topbar Sync --------------------
function renderTopbar() {
  btnUK.classList.toggle('active', !state.useAmericanEnglish);
  btnUS.classList.toggle('active', state.useAmericanEnglish);
  toggleUnlockAll.checked = state.unlockAllDemo;

  const count = state.dailyCompletedIds.length;
  const dots = dailyDots.querySelectorAll('.dot');
  dots.forEach((d, idx) => d.classList.toggle('filled', idx < Math.min(count, 3)));
  dailyCountText.textContent = `${count} / 3`;
}

// -------------------- Tree Scene (TreeOptimised) --------------------
function renderTreeFilters() {
  const container = document.getElementById('groupFilters');
  container.innerHTML = '';

  const allBtn = document.createElement('button');
  allBtn.className = `filter-chip ${activeFilterGroup === 0 ? 'active' : ''}`;
  allBtn.textContent = '全部 10 組 (92)';
  allBtn.addEventListener('click', () => {
    activeFilterGroup = 0;
    renderTree();
  });
  container.appendChild(allBtn);

  COLOR_GROUPS.forEach((g) => {
    const btn = document.createElement('button');
    btn.className = `filter-chip ${activeFilterGroup === g.id ? 'active' : ''}`;
    btn.innerHTML = `<span class="filter-swatch" style="background:${g.color}"></span>組 ${g.id}`;
    btn.addEventListener('click', () => {
      activeFilterGroup = g.id;
      renderTree();
    });
    container.appendChild(btn);
  });
}

function renderTree() {
  renderTopbar();
  renderTreeFilters();

  // Stats
  let completedCount = 0;
  let totalUnknown = 0;
  LESSONS.forEach((l) => {
    const ls = state.lessons[l.id];
    if (ls.completed) completedCount++;
    totalUnknown += ls.unknownWords.length;
  });
  document.getElementById('statCompleted').textContent = completedCount;
  document.getElementById('statUnknown').textContent = totalUnknown;

  const board = document.getElementById('treeBoard');
  board.innerHTML = '';

  const groupsToShow =
    activeFilterGroup === 0
      ? COLOR_GROUPS
      : COLOR_GROUPS.filter((g) => g.id === activeFilterGroup);

  groupsToShow.forEach((group) => {
    const groupLessons = LESSONS.filter((l) => l.colorGroup === group.id);
    const doneInGroup = groupLessons.filter((l) => state.lessons[l.id].completed).length;

    const branchEl = document.createElement('div');
    branchEl.className = 'tree-branch';
    branchEl.style.setProperty('--branch-color', group.color);
    branchEl.style.setProperty('--branch-bg', group.bg);
    branchEl.style.setProperty('--branch-dark', group.dark);

    branchEl.innerHTML = `
      <div class="branch-header">
        <div class="branch-title">
          <span class="branch-dot"></span>
          <span>${group.name}</span>
        </div>
        <div class="branch-count">${doneInGroup} / ${groupLessons.length} 課完成</div>
      </div>
      <div class="branch-nodes"></div>
    `;

    const nodesWrap = branchEl.querySelector('.branch-nodes');

    groupLessons.forEach((lesson) => {
      const ls = state.lessons[lesson.id];
      const isUnlocked = state.unlockAllDemo || ls.unlocked;

      const btn = document.createElement('button');
      btn.className = 'phoneme-node';
      if (!isUnlocked) btn.classList.add('locked');
      if (ls.completed) btn.classList.add('completed');
      if (lesson.hasRealVideo) btn.classList.add('has-video');

      const statusIcon = ls.completed ? '✅' : isUnlocked ? '🌱' : '🔒';
      btn.innerHTML = `
        <span class="node-status-icon">${statusIcon}</span>
        <div class="node-spelling">${lesson.spelling}</div>
        <div class="node-keyword">${lesson.keyword}</div>
        <div class="node-progress">
          <div class="node-progress-bar" style="width:${ls.recognition}%"></div>
        </div>
      `;

      btn.addEventListener('click', () => {
        if (!isUnlocked) {
          showToast('尚未解鎖！可開啟右上角「全解鎖」自由測試任何一課');
          return;
        }
        openLesson(lesson.id);
      });

      nodesWrap.appendChild(btn);
    });

    board.appendChild(branchEl);
  });
}

// -------------------- Learning Scene --------------------
function openLesson(lessonId) {
  const lesson = LESSONS.find((l) => l.id === lessonId);
  if (!lesson) return;
  currentLesson = lesson;
  currentStage = 'prompt';
  reviewUnknownOnly = false;

  const group = getGroupMeta(lesson.colorGroup);
  document.documentElement.style.setProperty('--accent', group.color);
  document.documentElement.style.setProperty('--accent-bg', group.bg);

  sceneTree.classList.add('hidden');
  sceneLearning.classList.remove('hidden');

  renderLearningHeader();
  switchLearningStage('prompt');

  // Auto-play model prompt pronunciation when entering lesson
  setTimeout(() => {
    playLessonAudio(lesson, lesson.promptAudioName, `${lesson.spelling} in ${lesson.keyword}`);
  }, 260);
}

function renderLearningHeader() {
  const group = getGroupMeta(currentLesson.colorGroup);
  const ls = state.lessons[currentLesson.id];
  document.getElementById('learnGroupPill').textContent = group.name;
  document.getElementById('learnSessionPill').textContent = currentLesson.sessionFolder;
  document.getElementById('learnMasteryPill').textContent = `認識值 ${ls.recognition}%`;
}

function switchLearningStage(stage) {
  currentStage = stage;
  document.getElementById('stagePrompt').classList.toggle('hidden', stage !== 'prompt');
  document.getElementById('stagePractice').classList.toggle('hidden', stage !== 'practice');
  document.getElementById('tabStagePrompt').classList.toggle('active', stage === 'prompt');
  document.getElementById('tabStagePractice').classList.toggle('active', stage === 'practice');

  if (stage === 'prompt') {
    renderPromptStage();
  } else {
    initPracticeStage();
  }
}

// ---- Stage A: Prompt + Lip-Sync Video + Hand/Head/Mouth/Move ----
function renderPromptStage() {
  const lesson = currentLesson;
  document.getElementById('promptSpellingBadge').textContent = lesson.spelling;

  // Highlight target spelling inside keyword
  const kw = lesson.keyword;
  const idx = kw.toLowerCase().indexOf(lesson.spelling.toLowerCase());
  const kwHtml =
    idx >= 0
      ? `${kw.slice(0, idx)}<span class="hl">${kw.slice(idx, idx + lesson.spelling.length)}</span>${kw.slice(idx + lesson.spelling.length)}`
      : kw;
  document.getElementById('promptKeywordDisplay').innerHTML = kwHtml;

  const accentLabel = state.useAmericanEnglish ? '美式 US' : '英式 UK';
  document.getElementById('promptAudioMeta').innerHTML =
    `提示音檔名：<code>${lesson.promptAudioName}</code> · ${accentLabel}`;

  renderLipVideo();
  renderCues();
}

function renderLipVideo() {
  const lesson = currentLesson;
  const accentCode = state.useAmericanEnglish ? 'us' : 'en';
  const fileName = `${lesson.keyword}_${accentCode}_angle${videoAngle}.webm`;
  const videoPath = `./assets/videos/${fileName}`;

  const videoEl = document.getElementById('lipVideo');
  const fallbackEl = document.getElementById('videoFallback');

  document.getElementById('btnAngle1').classList.toggle('active', videoAngle === 1);
  document.getElementById('btnAngle2').classList.toggle('active', videoAngle === 2);
  document.getElementById('btnSlowMo').classList.toggle('active', videoSlowMo);

  if (lesson.hasRealVideo) {
    fallbackEl.classList.add('hidden');
    videoEl.classList.remove('hidden');
    if (!videoEl.src.endsWith(fileName)) {
      videoEl.src = videoPath;
    }
    videoEl.playbackRate = videoSlowMo ? 0.7 : 1.0;
    videoEl.play().catch(() => {});
  } else {
    videoEl.pause();
    videoEl.classList.add('hidden');
    fallbackEl.classList.remove('hidden');
    document.getElementById('videoFallbackPath').textContent = `預期檔案：assets/videos/${fileName}`;
  }
}

function renderCues() {
  document.querySelectorAll('.cue-pill').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.cue === activeCue);
  });
  document.getElementById('cueContent').textContent = currentLesson.cues[activeCue];
}

// ---- Stage B: Word Practice ----
function initPracticeStage() {
  const ls = state.lessons[currentLesson.id];
  buildActiveWordList();
  activeWordPos = Math.min(ls.currentWordIndex || 0, Math.max(activeWordList.length - 1, 0));
  renderPracticeWord(true);
}

function buildActiveWordList() {
  const ls = state.lessons[currentLesson.id];
  if (reviewUnknownOnly && ls.unknownWords.length > 0) {
    activeWordList = currentLesson.words.filter((w) => ls.unknownWords.includes(w.index));
  } else {
    reviewUnknownOnly = false;
    activeWordList = [...currentLesson.words];
  }
}

function renderPracticeWord(allowAutoSpeak = false) {
  const ls = state.lessons[currentLesson.id];
  const wordObj = activeWordList[activeWordPos] || currentLesson.words[0];

  document.getElementById('lessonUnknownCount').textContent = ls.unknownWords.length;
  document.getElementById('btnReviewUnknown').classList.toggle('active', reviewUnknownOnly);
  document.getElementById('practiceCounter').textContent =
    `第 ${activeWordPos + 1} / ${activeWordList.length} 字${reviewUnknownOnly ? '（待加強複習）' : ''}`;

  const pct = Math.round(((activeWordPos + 1) / Math.max(activeWordList.length, 1)) * 100);
  document.getElementById('practiceProgressBar').style.width = `${pct}%`;

  const autoSpeakBadge = document.getElementById('autoSpeakBadge');
  autoSpeakBadge.classList.toggle('hidden', activeWordPos >= 3);

  // Render chunks
  const stageEl = document.getElementById('wordChunksStage');
  isWordExpanded = false;
  stageEl.classList.remove('expanded');
  stageEl.innerHTML = '';

  wordObj.chunks.forEach((chunk) => {
    const span = document.createElement('span');
    span.className = `word-chunk ${chunk.isTarget ? 'target' : ''}`;
    span.textContent = chunk.text;
    stageEl.appendChild(span);
  });

  // Reset recording UI for new word
  resetMicUI();

  // Render bottom word strip
  const stripEl = document.getElementById('wordStrip');
  stripEl.innerHTML = '';
  activeWordList.forEach((w, idx) => {
    const pill = document.createElement('button');
    pill.className = 'word-pill';
    if (idx === activeWordPos) pill.classList.add('current');
    if (ls.unknownWords.includes(w.index)) pill.classList.add('unknown');
    else if (idx < (ls.currentWordIndex || 0)) pill.classList.add('done');
    pill.textContent = w.text;
    pill.addEventListener('click', () => {
      activeWordPos = idx;
      renderPracticeWord(true);
    });
    stripEl.appendChild(pill);
  });

  // Spec: First 3 words auto-pronounce + gentle expand/contract demo
  if (allowAutoSpeak && activeWordPos < 3) {
    setTimeout(() => {
      playLessonAudio(currentLesson, wordObj.text.toLowerCase(), wordObj.text);
    }, 220);
  }
}

function toggleWordExpand() {
  const stageEl = document.getElementById('wordChunksStage');
  isWordExpanded = !isWordExpanded;
  stageEl.classList.toggle('expanded', isWordExpanded);
  if (isWordExpanded) sfxWordExpand();
  else sfxWordContract();
}

function handleWordDecision(isKnown) {
  const ls = state.lessons[currentLesson.id];
  const wordObj = activeWordList[activeWordPos];

  if (isKnown) {
    ls.unknownWords = ls.unknownWords.filter((idx) => idx !== wordObj.index);
  } else {
    ls.wrongCount += 1;
    if (!ls.unknownWords.includes(wordObj.index)) {
      ls.unknownWords.push(wordObj.index);
    }
    showToast(`已將「${wordObj.text}」加入 unknownWords 待加強清單`);
  }

  // Update recognition
  const totalWords = currentLesson.words.length;
  const knownCount = Math.max(0, Math.min(totalWords, activeWordPos + 1 - ls.unknownWords.length));
  ls.recognition = Math.max(ls.recognition, Math.round((knownCount / totalWords) * 100));

  if (activeWordPos + 1 < activeWordList.length) {
    activeWordPos += 1;
    if (!reviewUnknownOnly) {
      ls.currentWordIndex = Math.max(ls.currentWordIndex, activeWordPos);
    }
    saveState();
    renderLearningHeader();
    renderPracticeWord(true);
  } else {
    // Completed the lesson!
    completeCurrentLesson();
  }
}

function completeCurrentLesson() {
  const ls = state.lessons[currentLesson.id];
  ls.completed = true;
  ls.recognition = 100;
  ls.currentWordIndex = 0;

  // Unlock next lesson in sequence
  const nextLesson = LESSONS[currentLesson.index + 1];
  if (nextLesson) {
    state.lessons[nextLesson.id].unlocked = true;
  }

  // Track daily 3 sounds
  const alreadyToday = state.dailyCompletedIds.includes(currentLesson.id);
  if (!alreadyToday) {
    state.dailyCompletedIds.push(currentLesson.id);
  }

  saveState();
  renderTopbar();
  renderLearningHeader();

  const totalCompleted = LESSONS.filter((l) => state.lessons[l.id].completed).length;
  const dailyCount = state.dailyCompletedIds.length;

  if (totalCompleted >= LESSONS.length) {
    showCelebration('🏆', '全部 92 課通關！', '太驚人了！你已經完成整棵音素樹的所有拼寫目標！', true);
  } else if (!alreadyToday && dailyCount === 3) {
    showCelebration('🎊', '今日 3 個音達標！', '太棒了！你完成了今天 3 個拼寫目標的黃金學習節奏！', true);
  } else {
    showCelebration('🎉', `完成「${currentLesson.spelling} in ${currentLesson.keyword}」！`, `今日進度：${dailyCount} / 3 個音。繼續保持！`, false);
  }
}

// -------------------- Microphone Recording & Playback --------------------
function resetMicUI() {
  stopRecordingIfNeeded();
  recordedAudioUrl = null;
  detectedVoice = false;
  document.getElementById('btnPlayRecording').classList.add('hidden');
  document.getElementById('micStatus').textContent = '點擊錄音，說出單字並回放比對';
  document.getElementById('micMeterFill').style.width = '0%';
}

async function toggleRecording() {
  if (isRecording) {
    stopRecordingIfNeeded();
    return;
  }

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showToast('請透過本機伺服器（start.bat / localhost）或 HTTPS 開啟以使用麥克風');
    return;
  }

  try {
    micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    audioChunks = [];
    detectedVoice = false;

    const ctx = getAudioCtx();
    const source = ctx.createMediaStreamSource(micStream);
    micAnalyser = ctx.createAnalyser();
    micAnalyser.fftSize = 256;
    source.connect(micAnalyser);

    mediaRecorder = new MediaRecorder(micStream);
    mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) audioChunks.push(e.data);
    };
    mediaRecorder.onstop = () => {
      const blob = new Blob(audioChunks, { type: 'audio/webm' });
      recordedAudioUrl = URL.createObjectURL(blob);
      if (detectedVoice) {
        document.getElementById('btnPlayRecording').classList.remove('hidden');
        document.getElementById('micStatus').textContent = '✅ 已偵測到聲音！點擊「回放我的聲音」聽聽看';
      } else {
        document.getElementById('btnPlayRecording').classList.remove('hidden');
        document.getElementById('micStatus').textContent = '錄音完成（聲音較小，仍可點擊回放）';
      }
    };

    mediaRecorder.start();
    isRecording = true;
    document.getElementById('btnRecord').classList.add('recording');
    document.getElementById('btnRecord').textContent = '⏹ 停止錄音';
    document.getElementById('micStatus').textContent = '🎙️ 錄音中... 請大聲念出單字';

    monitorMicLevel();
  } catch (err) {
    showToast('無法存取麥克風，請確認瀏覽器權限');
  }
}

function monitorMicLevel() {
  if (!isRecording || !micAnalyser) return;
  const data = new Uint8Array(micAnalyser.frequencyBinCount);
  micAnalyser.getByteFrequencyData(data);
  const avg = data.reduce((a, b) => a + b, 0) / data.length;
  const pct = Math.min(100, Math.round(avg * 2.2));
  document.getElementById('micMeterFill').style.width = `${pct}%`;
  if (pct > 18) detectedVoice = true;
  micRafId = requestAnimationFrame(monitorMicLevel);
}

function stopRecordingIfNeeded() {
  if (!isRecording) return;
  isRecording = false;
  cancelAnimationFrame(micRafId);
  if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    mediaRecorder.stop();
  }
  if (micStream) {
    micStream.getTracks().forEach((t) => t.stop());
    micStream = null;
  }
  document.getElementById('btnRecord').classList.remove('recording');
  document.getElementById('btnRecord').textContent = '🎤 按住或點擊錄音';
  document.getElementById('micMeterFill').style.width = '0%';
}

function playRecordedAudio() {
  if (!recordedAudioUrl) return;
  const audio = new Audio(recordedAudioUrl);
  audio.play();
}

// -------------------- Celebration & Confetti --------------------
function showCelebration(emoji, title, desc, isGrand) {
  document.getElementById('celebrationEmoji').textContent = emoji;
  document.getElementById('celebrationTitle').textContent = title;
  document.getElementById('celebrationDesc').textContent = desc;
  document.getElementById('celebrationModal').classList.remove('hidden');
  sfxCelebration(isGrand);
  launchConfetti();
}

function launchConfetti() {
  const canvas = document.getElementById('confettiCanvas');
  const ctx = canvas.getContext('2d');
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  const colors = COLOR_GROUPS.map((g) => g.color);
  const particles = Array.from({ length: 90 }, () => ({
    x: Math.random() * canvas.width,
    y: -20 - Math.random() * 200,
    vx: (Math.random() - 0.5) * 4,
    vy: 2.5 + Math.random() * 4,
    size: 6 + Math.random() * 6,
    color: colors[Math.floor(Math.random() * colors.length)],
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() - 0.5) * 0.2,
  }));

  let frames = 0;
  function tick() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    particles.forEach((p) => {
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vrot;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
      ctx.restore();
    });
    frames++;
    if (frames < 150) requestAnimationFrame(tick);
    else ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  tick();
}

// -------------------- Event Wiring --------------------
function bindEvents() {
  // Home & Tutorial
  document.getElementById('btnHome').addEventListener('click', () => {
    stopRecordingIfNeeded();
    sceneLearning.classList.add('hidden');
    sceneTree.classList.remove('hidden');
    renderTree();
  });

  document.getElementById('btnTutorial').addEventListener('click', () => {
    sceneIntro.classList.remove('hidden');
  });

  document.getElementById('btnStartApp').addEventListener('click', () => {
    state.seenIntro = true;
    saveState();
    sceneIntro.classList.add('hidden');
  });

  // Accent switch
  btnUK.addEventListener('click', () => {
    state.useAmericanEnglish = false;
    saveState();
    renderTopbar();
    if (currentLesson && currentStage === 'prompt') renderPromptStage();
    showToast('已切換為 🇬🇧 英式發音（預設）');
  });

  btnUS.addEventListener('click', () => {
    state.useAmericanEnglish = true;
    saveState();
    renderTopbar();
    if (currentLesson && currentStage === 'prompt') renderPromptStage();
    showToast('已切換為 🇺🇸 美式發音（useAmericanEnglish）');
  });

  // Unlock all demo toggle
  toggleUnlockAll.addEventListener('change', (e) => {
    state.unlockAllDemo = e.target.checked;
    saveState();
    renderTree();
  });

  // Demo quick-jump chips
  document.querySelectorAll('.demo-chip').forEach((chip) => {
    chip.addEventListener('click', () => openLesson(chip.dataset.lesson));
  });

  // Learning navigation
  document.getElementById('btnBackToTree').addEventListener('click', () => {
    stopRecordingIfNeeded();
    document.getElementById('lipVideo').pause();
    sceneLearning.classList.add('hidden');
    sceneTree.classList.remove('hidden');
    renderTree();
  });

  document.getElementById('tabStagePrompt').addEventListener('click', () => switchLearningStage('prompt'));
  document.getElementById('tabStagePractice').addEventListener('click', () => switchLearningStage('practice'));
  document.getElementById('btnGoPractice').addEventListener('click', () => switchLearningStage('practice'));

  document.getElementById('btnPlayPrompt').addEventListener('click', () => {
    playLessonAudio(currentLesson, currentLesson.promptAudioName, `${currentLesson.spelling} in ${currentLesson.keyword}`);
  });

  document.getElementById('btnFallbackSpeak').addEventListener('click', () => {
    playLessonAudio(currentLesson, currentLesson.promptAudioName, `${currentLesson.spelling} in ${currentLesson.keyword}`);
  });

  // Video controls
  document.getElementById('btnAngle1').addEventListener('click', () => {
    videoAngle = 1;
    renderLipVideo();
  });
  document.getElementById('btnAngle2').addEventListener('click', () => {
    videoAngle = 2;
    renderLipVideo();
  });
  document.getElementById('btnSlowMo').addEventListener('click', () => {
    videoSlowMo = !videoSlowMo;
    renderLipVideo();
  });

  // Cue tabs
  document.querySelectorAll('.cue-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeCue = btn.dataset.cue;
      renderCues();
    });
  });

  // Practice stage actions
  document.getElementById('wordChunksStage').addEventListener('click', toggleWordExpand);
  document.getElementById('btnToggleExpand').addEventListener('click', toggleWordExpand);

  document.getElementById('btnSpeakWord').addEventListener('click', () => {
    const wordObj = activeWordList[activeWordPos];
    playLessonAudio(currentLesson, wordObj.text.toLowerCase(), wordObj.text);
  });

  document.getElementById('btnOpenMouthQuick').addEventListener('click', () => {
    switchLearningStage('prompt');
  });

  document.getElementById('btnReviewUnknown').addEventListener('click', () => {
    const ls = state.lessons[currentLesson.id];
    if (!reviewUnknownOnly && ls.unknownWords.length === 0) {
      showToast('目前沒有標記待加強的單字');
      return;
    }
    reviewUnknownOnly = !reviewUnknownOnly;
    buildActiveWordList();
    activeWordPos = 0;
    renderPracticeWord(true);
  });

  document.getElementById('btnRecord').addEventListener('click', toggleRecording);
  document.getElementById('btnPlayRecording').addEventListener('click', playRecordedAudio);

  document.getElementById('btnMarkUnknown').addEventListener('click', () => handleWordDecision(false));
  document.getElementById('btnMarkKnown').addEventListener('click', () => handleWordDecision(true));

  // Celebration modal
  document.getElementById('btnCelebrationClose').addEventListener('click', () => {
    document.getElementById('celebrationModal').classList.add('hidden');
    sceneLearning.classList.add('hidden');
    sceneTree.classList.remove('hidden');
    renderTree();
  });
}

// -------------------- Init --------------------
async function initApp() {
  bindEvents();
  const driveData = await hydrateFromDriveData();
  renderTree();
  if (driveData && driveData.totalWords > 0) {
    showToast(`已載入 Google Drive 完整課表：${driveData.sessionCount} 課、${driveData.totalWords} 個單字`);
  }
  if (!state.seenIntro) {
    sceneIntro.classList.remove('hidden');
  }
}

initApp();
