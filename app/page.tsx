"use client";

import { useState, useRef, useEffect } from "react";

// =========================================================
// 📸 정답/오답 맞춤형 사진 배열
//    나중에 파일명을 직접 채워 넣으세요!
// =========================================================

/** 정답(O)일 때 보여줄 사진 — public/photos/happy/ 폴더 */
const HAPPY_PHOTOS: string[] = [
  "/photos/happy/photo_1.webp",
  "/photos/happy/photo_2.jpg",
  "/photos/happy/photo_4.jpg",
  "/photos/happy/photo_9.webp",
  "/photos/happy/photo_10.jpg",
  "/photos/happy/photo_12.jpg",
  "/photos/happy/photo_14.jpg",
  "/photos/happy/photo_16.jpg",
  "/photos/happy/photo_17.jpg",
  "/photos/happy/photo_18.jpg",
];

/** 오답(X)일 때 보여줄 사진 — public/photos/sad/ 폴더 */
const SAD_PHOTOS: string[] = [
  "/photos/sad/photo_3.jpg",
  "/photos/sad/photo_5.webp",
  "/photos/sad/photo_6.jpg",
  "/photos/sad/photo_7.webp",
  "/photos/sad/photo_8.jpg",
  "/photos/sad/photo_11.webp",
  "/photos/sad/photo_13.webp",
  "/photos/sad/photo_15.jpg",
  "/photos/sad/photo_19.jpg",
];

/** HAPPY/SAD 배열 모두 비었을 때 사용하는 전체 폴백 */
const ALL_PHOTOS: string[] = [...HAPPY_PHOTOS, ...SAD_PHOTOS];

// =========================================================
// 🔊 사운드 URL 설정
// =========================================================

/**
 * BGM: 신나는 어린이 맞춤형 로열티프리 트랙
 * 교체하려면 이 URL을 바꾸세요
 */
const BGM_URL = "/bgm.mp3";

// =========================================================
// 🎵 Web Audio API 효과음 합성
//    외부 URL 없이 브라우저 내장 엔진으로 직접 소리를 만듦
// =========================================================

/** AudioContext 재사용 (Chrome 최대 6개 제한 우회) */
let _audioCtx: AudioContext | null = null;
function getAudioCtx(): AudioContext {
  if (!_audioCtx) {
    _audioCtx = new (
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext
    )();
  }
  if (_audioCtx.state === "suspended") _audioCtx.resume();
  return _audioCtx;
}

/**
 * 정답 효과음 — 딩동댕 🎵
 * sine파 C5(523Hz) → E5(659Hz) → G5(784Hz) 를 0.18초 간격으로 연주
 */
function playCorrectSound() {
  try {
    const ctx = getAudioCtx();
    const notes = [523.25, 659.25, 783.99]; // C5, E5, G5
    notes.forEach((freq, i) => {
      const osc  = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "sine";
      osc.frequency.value = freq;
      const t0 = ctx.currentTime + i * 0.18;
      const t1 = t0 + 0.28;
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(0.45, t0 + 0.02); // 부드러운 어택
      gain.gain.exponentialRampToValueAtTime(0.001, t1);
      osc.start(t0);
      osc.stop(t1);
    });
  } catch (e) {
    console.log("playCorrectSound error:", e);
  }
}

/**
 * 오답 효과음 — 땡! 🔔
 * square파 150Hz, 0.4초 — 옛날 퀴즈 프로의 둔탁한 '땡' 느낌
 */
function playWrongSound() {
  try {
    const ctx  = getAudioCtx();
    const osc  = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = "square";
    osc.frequency.value = 150;
    const t0 = ctx.currentTime;
    const t1 = t0 + 0.4;
    gain.gain.setValueAtTime(0.55, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t1);
    osc.start(t0);
    osc.stop(t1);
  } catch (e) {
    console.log("playWrongSound error:", e);
  }
}

// =========================================================
// 타입 · 카테고리 · 문제 데이터 (형상기억 플래시카드)
// =========================================================

type Screen = "home" | "quiz";
type CategoryId =
  | "animals"
  | "fruits"
  | "vehicles"
  | "town"
  | "nature"
  | "body"
  | "toys"
  | "food"
  | "colors"
  | "numbers";

/** 플래시카드 문제: icon(이모지) + word(단어) 쌍이 맞으면 isCorrect=true */
type Question = { icon: string; word: string; isCorrect: boolean };
type Feedback = { show: boolean; isCorrect: boolean; photo: string };

const CATEGORIES: { id: CategoryId; name: string; icon: string; color: string }[] = [
  { id: "animals",  name: "동물 친구들",    icon: "🐾", color: "#10b981" },
  { id: "fruits",   name: "새콤달콤 과일",  icon: "🍓", color: "#f43f5e" },
  { id: "vehicles", name: "부릉부릉 탈것",  icon: "🚗", color: "#3b82f6" },
  { id: "town",     name: "우리 동네",      icon: "🏘️", color: "#f97316" },
  { id: "nature",   name: "자연과 날씨",    icon: "🌈", color: "#06b6d4" },
  { id: "body",     name: "내 몸",          icon: "💪", color: "#8b5cf6" },
  { id: "toys",     name: "장난감과 놀이",  icon: "🎮", color: "#ec4899" },
  { id: "food",     name: "맛있는 음식",    icon: "🍜", color: "#f59e0b" },
  { id: "colors",   name: "알록달록 색깔",  icon: "🎨", color: "#a855f7" },
  { id: "numbers",  name: "숫자 모양",      icon: "🔢", color: "#0ea5e9" },
];

const QUESTIONS: Record<CategoryId, Question[]> = {
  animals: [
    { icon: "🦁", word: "사자",    isCorrect: true  },
    { icon: "🐘", word: "코끼리",  isCorrect: true  },
    { icon: "🐶", word: "강아지",  isCorrect: true  },
    { icon: "🐱", word: "고양이",  isCorrect: true  },
    { icon: "🐰", word: "토끼",    isCorrect: true  },
    { icon: "🦊", word: "여우",    isCorrect: true  },
    { icon: "🐼", word: "판다",    isCorrect: true  },
    { icon: "🐧", word: "펭귄",    isCorrect: true  },
    { icon: "🐸", word: "개구리",  isCorrect: true  },
    { icon: "🦋", word: "나비",    isCorrect: true  },
    { icon: "🦁", word: "호랑이",  isCorrect: false },
    { icon: "🐘", word: "기린",    isCorrect: false },
    { icon: "🐶", word: "고양이",  isCorrect: false },
    { icon: "🐱", word: "강아지",  isCorrect: false },
    { icon: "🐰", word: "다람쥐",  isCorrect: false },
    { icon: "🦊", word: "늑대",    isCorrect: false },
  ],
  fruits: [
    { icon: "🍎", word: "사과",      isCorrect: true  },
    { icon: "🍌", word: "바나나",    isCorrect: true  },
    { icon: "🍓", word: "딸기",      isCorrect: true  },
    { icon: "🍇", word: "포도",      isCorrect: true  },
    { icon: "🍊", word: "오렌지",    isCorrect: true  },
    { icon: "🍋", word: "레몬",      isCorrect: true  },
    { icon: "🍑", word: "복숭아",    isCorrect: true  },
    { icon: "🍍", word: "파인애플",  isCorrect: true  },
    { icon: "🥝", word: "키위",      isCorrect: true  },
    { icon: "🍒", word: "체리",      isCorrect: true  },
    { icon: "🍎", word: "바나나",    isCorrect: false },
    { icon: "🍌", word: "사과",      isCorrect: false },
    { icon: "🍓", word: "포도",      isCorrect: false },
    { icon: "🍇", word: "딸기",      isCorrect: false },
    { icon: "🍊", word: "레몬",      isCorrect: false },
  ],
  vehicles: [
    { icon: "✈️", word: "비행기",    isCorrect: true  },
    { icon: "🚗", word: "자동차",    isCorrect: true  },
    { icon: "🚂", word: "기차",      isCorrect: true  },
    { icon: "🚢", word: "배",        isCorrect: true  },
    { icon: "🚁", word: "헬리콥터",  isCorrect: true  },
    { icon: "🚲", word: "자전거",    isCorrect: true  },
    { icon: "🚀", word: "로켓",      isCorrect: true  },
    { icon: "🚌", word: "버스",      isCorrect: true  },
    { icon: "🚕", word: "택시",      isCorrect: true  },
    { icon: "⛵", word: "요트",      isCorrect: true  },
    { icon: "✈️", word: "기차",      isCorrect: false },
    { icon: "🚗", word: "버스",      isCorrect: false },
    { icon: "🚂", word: "비행기",    isCorrect: false },
    { icon: "🚢", word: "자동차",    isCorrect: false },
    { icon: "🚁", word: "로켓",      isCorrect: false },
  ],
  town: [
    { icon: "🏥", word: "병원",    isCorrect: true  },
    { icon: "🏫", word: "학교",    isCorrect: true  },
    { icon: "🏦", word: "은행",    isCorrect: true  },
    { icon: "🏠", word: "집",      isCorrect: true  },
    { icon: "🌳", word: "공원",    isCorrect: true  },
    { icon: "🚒", word: "소방서",  isCorrect: true  },
    { icon: "🚓", word: "경찰서",  isCorrect: true  },
    { icon: "📚", word: "도서관",  isCorrect: true  },
    { icon: "🏪", word: "편의점",  isCorrect: true  },
    { icon: "⛪", word: "교회",    isCorrect: true  },
    { icon: "🏥", word: "학교",    isCorrect: false },
    { icon: "🏫", word: "병원",    isCorrect: false },
    { icon: "🏠", word: "은행",    isCorrect: false },
    { icon: "🚒", word: "경찰서",  isCorrect: false },
    { icon: "🚓", word: "소방서",  isCorrect: false },
  ],
  nature: [
    { icon: "☀️", word: "해",      isCorrect: true  },
    { icon: "🌧️", word: "비",      isCorrect: true  },
    { icon: "❄️", word: "눈",      isCorrect: true  },
    { icon: "🌈", word: "무지개",  isCorrect: true  },
    { icon: "⛅", word: "구름",    isCorrect: true  },
    { icon: "🌊", word: "파도",    isCorrect: true  },
    { icon: "🌸", word: "꽃",      isCorrect: true  },
    { icon: "🍂", word: "낙엽",    isCorrect: true  },
    { icon: "⚡", word: "번개",    isCorrect: true  },
    { icon: "🌙", word: "달",      isCorrect: true  },
    { icon: "☀️", word: "달",      isCorrect: false },
    { icon: "🌧️", word: "눈",      isCorrect: false },
    { icon: "❄️", word: "비",      isCorrect: false },
    { icon: "🌙", word: "해",      isCorrect: false },
    { icon: "⛅", word: "무지개",  isCorrect: false },
  ],
  body: [
    { icon: "👁️", word: "눈",    isCorrect: true  },
    { icon: "👃", word: "코",    isCorrect: true  },
    { icon: "👂", word: "귀",    isCorrect: true  },
    { icon: "👄", word: "입",    isCorrect: true  },
    { icon: "🦷", word: "이",    isCorrect: true  },
    { icon: "💪", word: "팔",    isCorrect: true  },
    { icon: "🦵", word: "다리",  isCorrect: true  },
    { icon: "🦶", word: "발",    isCorrect: true  },
    { icon: "✋", word: "손",    isCorrect: true  },
    { icon: "🫀", word: "심장",  isCorrect: true  },
    { icon: "👁️", word: "코",    isCorrect: false },
    { icon: "👃", word: "귀",    isCorrect: false },
    { icon: "👂", word: "눈",    isCorrect: false },
    { icon: "💪", word: "다리",  isCorrect: false },
    { icon: "🦵", word: "팔",    isCorrect: false },
  ],
  toys: [
    { icon: "🎮", word: "게임기",    isCorrect: true  },
    { icon: "🧸", word: "곰인형",    isCorrect: true  },
    { icon: "🎲", word: "주사위",    isCorrect: true  },
    { icon: "🎨", word: "그림",      isCorrect: true  },
    { icon: "🏀", word: "농구공",    isCorrect: true  },
    { icon: "⚽", word: "축구공",    isCorrect: true  },
    { icon: "🪁", word: "활",        isCorrect: true  },
    { icon: "🎯", word: "과녁",      isCorrect: true  },
    { icon: "🪆", word: "마트료시카",isCorrect: true  },
    { icon: "🎠", word: "회전목마",  isCorrect: true  },
    { icon: "🎮", word: "곰인형",    isCorrect: false },
    { icon: "🧸", word: "게임기",    isCorrect: false },
    { icon: "🏀", word: "축구공",    isCorrect: false },
    { icon: "⚽", word: "농구공",    isCorrect: false },
    { icon: "🎲", word: "과녁",      isCorrect: false },
  ],
  food: [
    { icon: "🍕", word: "피자",        isCorrect: true  },
    { icon: "🍔", word: "햄버거",      isCorrect: true  },
    { icon: "🍜", word: "라면",        isCorrect: true  },
    { icon: "🍦", word: "아이스크림",  isCorrect: true  },
    { icon: "🍰", word: "케이크",      isCorrect: true  },
    { icon: "🍩", word: "도넛",        isCorrect: true  },
    { icon: "🍣", word: "초밥",        isCorrect: true  },
    { icon: "🍫", word: "초콜릿",      isCorrect: true  },
    { icon: "🥗", word: "샐러드",      isCorrect: true  },
    { icon: "🍱", word: "도시락",      isCorrect: true  },
    { icon: "🍕", word: "햄버거",      isCorrect: false },
    { icon: "🍔", word: "피자",        isCorrect: false },
    { icon: "🍜", word: "도시락",      isCorrect: false },
    { icon: "🍦", word: "케이크",      isCorrect: false },
    { icon: "🍩", word: "초콜릿",      isCorrect: false },
  ],
  colors: [
    { icon: "🔴", word: "빨강",  isCorrect: true  },
    { icon: "🔵", word: "파랑",  isCorrect: true  },
    { icon: "🟢", word: "초록",  isCorrect: true  },
    { icon: "🟡", word: "노랑",  isCorrect: true  },
    { icon: "🟠", word: "주황",  isCorrect: true  },
    { icon: "🟣", word: "보라",  isCorrect: true  },
    { icon: "⚫", word: "검정",  isCorrect: true  },
    { icon: "⚪", word: "흰색",  isCorrect: true  },
    { icon: "🟤", word: "갈색",  isCorrect: true  },
    { icon: "🩷", word: "분홍",  isCorrect: true  },
    { icon: "🔴", word: "파랑",  isCorrect: false },
    { icon: "🔵", word: "빨강",  isCorrect: false },
    { icon: "🟢", word: "노랑",  isCorrect: false },
    { icon: "🟡", word: "초록",  isCorrect: false },
    { icon: "🟠", word: "보라",  isCorrect: false },
  ],
  numbers: [
    { icon: "1️⃣", word: "하나",  isCorrect: true  },
    { icon: "2️⃣", word: "둘",    isCorrect: true  },
    { icon: "3️⃣", word: "셋",    isCorrect: true  },
    { icon: "4️⃣", word: "넷",    isCorrect: true  },
    { icon: "5️⃣", word: "다섯",  isCorrect: true  },
    { icon: "6️⃣", word: "여섯",  isCorrect: true  },
    { icon: "7️⃣", word: "일곱",  isCorrect: true  },
    { icon: "8️⃣", word: "여덟",  isCorrect: true  },
    { icon: "9️⃣", word: "아홉",  isCorrect: true  },
    { icon: "🔟", word: "열",     isCorrect: true  },
    { icon: "1️⃣", word: "둘",    isCorrect: false },
    { icon: "2️⃣", word: "셋",    isCorrect: false },
    { icon: "3️⃣", word: "하나",  isCorrect: false },
    { icon: "4️⃣", word: "다섯",  isCorrect: false },
    { icon: "5️⃣", word: "여섯",  isCorrect: false },
  ],
};

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/** 정답/오답에 따라 올바른 사진 풀에서 랜덤 선택 */
function pickPhoto(isCorrect: boolean): string {
  const pool = isCorrect
    ? (HAPPY_PHOTOS.length > 0 ? HAPPY_PHOTOS : ALL_PHOTOS)
    : (SAD_PHOTOS.length > 0  ? SAD_PHOTOS  : ALL_PHOTOS);
  return pickRandom(pool);
}

// =========================================================
// 메인 앱 컴포넌트
// =========================================================

export default function App() {
  const [screen,     setScreen]     = useState<Screen>("home");
  const [categoryId, setCategoryId] = useState<CategoryId>("animals");
  const [question,   setQuestion]   = useState<Question>(QUESTIONS.animals[0]);
  const [feedback,   setFeedback]   = useState<Feedback | null>(null);
  const [score,      setScore]      = useState({ correct: 0, total: 0 });
  const [bgmMuted,   setBgmMuted]   = useState(false);

  // ── BGM ref (배경음악 <audio> 태그에 연결) ───────────
  const bgmRef     = useRef<HTMLAudioElement>(null);
  const bgmStarted = useRef(false);

  // ── 마운트 시 BGM 볼륨 0.2 초기화 ──────────────────
  useEffect(() => {
    if (bgmRef.current) bgmRef.current.volume = 0.12;
  }, []);

  // ── BGM 시작 (최초 사용자 인터랙션 시) ───────────────
  const startBGM = () => {
    if (bgmRef.current && !bgmStarted.current) {
      bgmRef.current.volume = 0.12;
      bgmRef.current
        .play()
        .catch((e) => console.log("BGM play blocked:", e));
      bgmStarted.current = true;
    }
  };

  // ── BGM 음소거/해제 토글 ────────────────────────────
  const toggleMute = () => {
    if (!bgmRef.current) return;
    const next = !bgmMuted;
    bgmRef.current.muted = next;
    setBgmMuted(next);
    if (!next && !bgmStarted.current) {
      bgmRef.current.play().catch((e) => console.log("BGM play blocked:", e));
      bgmStarted.current = true;
    }
  };

  // ── 퀴즈 시작 (카테고리 선택 시) ───────────────────
  const startQuiz = (cat: CategoryId) => {
    startBGM(); // 사용자 클릭 이벤트 → BGM 시작
    setCategoryId(cat);
    setQuestion(pickRandom(QUESTIONS[cat]));
    setScore({ correct: 0, total: 0 });
    setFeedback(null);
    setScreen("quiz");
  };

  // ── 정답/오답 처리 ──────────────────────────────────
  const handleAnswer = (userAnswer: boolean) => {
    if (feedback?.show) return;
    const isCorrect = userAnswer === question.isCorrect;
    const currentCat = categoryId; // 클로저 안전하게 캡처

    // Web Audio API로 직접 합성된 효과음 재생
    if (isCorrect) playCorrectSound();
    else           playWrongSound();
    setScore((s) => ({
      correct: s.correct + (isCorrect ? 1 : 0),
      total:   s.total + 1,
    }));
    setFeedback({ show: true, isCorrect, photo: pickPhoto(isCorrect) });

    setTimeout(() => {
      setFeedback(null);
      setQuestion(pickRandom(QUESTIONS[currentCat]));
    }, 1500);
  };

  const category = CATEGORIES.find((c) => c.id === categoryId)!;

  return (
    <>
      {/* ── BGM 오디오 엘리먼트 (SFX는 Web Audio API로 직접 합성) ── */}
      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      <audio ref={bgmRef} src={BGM_URL} loop preload="none" style={{ display: "none" }} />

      {/* 음소거/해제 토글 버튼 — 전 화면 우측 상단 고정 */}
      <MuteButton muted={bgmMuted} onToggle={toggleMute} />

      {screen === "home" ? (
        <HomeScreen onStart={startQuiz} />
      ) : (
        <QuizScreen
          question={question}
          score={score}
          feedback={feedback}
          category={category}
          onAnswer={handleAnswer}
          onChangeCategory={() => setScreen("home")}
        />
      )}
    </>
  );
}

// =========================================================
// 🔇 음소거 버튼
// =========================================================
function MuteButton({ muted, onToggle }: { muted: boolean; onToggle: () => void }) {
  return (
    <button
      onClick={onToggle}
      title={muted ? "음악 켜기" : "음악 끄기"}
      className="fixed top-3 right-3 z-50 w-12 h-12 rounded-full shadow-lg flex items-center justify-center text-2xl transition-all active:scale-90"
      style={{
        backgroundColor: muted ? "#e5e7eb" : "#fde68a",
        border: "2px solid",
        borderColor: muted ? "#9ca3af" : "#f59e0b",
      }}
    >
      {muted ? "🔇" : "🎵"}
    </button>
  );
}

// =========================================================
// 🏠 홈 화면
// =========================================================
function HomeScreen({ onStart }: { onStart: (cat: CategoryId) => void }) {
  return (
    <main
      className="min-h-screen flex flex-col items-center py-10 px-4"
      style={{ backgroundColor: "#fffde7" }}
    >
      <div className="text-6xl mb-3">🎓</div>
      <h1
        className="text-3xl font-black text-center mb-1"
        style={{ color: "#d97706" }}
      >
        어린이 O / X 퀴즈
      </h1>
      <p className="text-gray-500 font-bold mb-8">놀이를 골라요!</p>

      <div className="grid grid-cols-2 gap-4 w-full max-w-sm pb-6">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            onClick={() => onStart(cat.id)}
            className="flex flex-col items-center justify-center gap-2 rounded-3xl py-7 px-4 shadow-lg active:scale-95 transition-all"
            style={{ backgroundColor: cat.color }}
          >
            <span className="text-5xl">{cat.icon}</span>
            <span className="text-base font-black text-white text-center leading-tight">
              {cat.name}
            </span>
          </button>
        ))}
      </div>
    </main>
  );
}

// =========================================================
// 🎯 퀴즈 화면
// =========================================================
function QuizScreen({
  question,
  score,
  feedback,
  category,
  onAnswer,
  onChangeCategory,
}: {
  question:          Question;
  score:             { correct: number; total: number };
  feedback:          Feedback | null;
  category:          (typeof CATEGORIES)[0];
  onAnswer:          (answer: boolean) => void;
  onChangeCategory:  () => void;
}) {
  return (
    <main
      className="min-h-screen flex flex-col items-center py-6 px-4"
      style={{ backgroundColor: "#fffde7" }}
    >
      {/* 헤더 */}
      <div className="flex items-center justify-between w-full max-w-sm mb-4 gap-2">
        <button
          onClick={onChangeCategory}
          className="rounded-2xl px-4 py-2 font-bold text-white text-sm shadow active:scale-95 transition-all whitespace-nowrap"
          style={{ backgroundColor: category.color }}
        >
          ← 다른 놀이
        </button>
        <div
          className="rounded-2xl px-4 py-2 font-bold text-sm shadow"
          style={{ backgroundColor: category.color + "22", color: category.color }}
        >
          {category.icon} {category.name}
        </div>
      </div>

      {/* 점수 */}
      <p className="text-base font-bold text-amber-600 mb-5">
        ⭐ 맞힌 문제: {score.correct} / {score.total}
      </p>

      {/* 플래시 단어카드 */}
      <div
        className="bg-white rounded-3xl shadow-xl w-full max-w-sm flex flex-col items-center mb-8 border-4 overflow-hidden"
        style={{ borderColor: category.color + "88" }}
      >
        {/* 작은 힌트 텍스트 */}
        <p className="text-xs font-bold text-gray-400 mt-3 tracking-widest">
          이 그림이 맞나요?
        </p>

        {/* 이모지 — 화면의 1/3을 차지하는 초대형 크기 */}
        <div
          className="select-none leading-none text-center"
          style={{ fontSize: "clamp(6rem, 28vw, 10rem)", lineHeight: 1.1, padding: "12px 0 8px" }}
        >
          {question.icon}
        </div>

        {/* 단어 텍스트 — 두껍고 크게 */}
        <div
          className="font-black text-center tracking-wide pb-6"
          style={{
            fontSize: "clamp(2.2rem, 10vw, 3.5rem)",
            color: category.color,
            textShadow: `0 2px 0 ${category.color}33`,
          }}
        >
          {question.word}
        </div>
      </div>

      {/* O / X 버튼 */}
      <div className="flex gap-6 w-full max-w-sm">
        <button
          onClick={() => onAnswer(true)}
          disabled={!!feedback?.show}
          className="flex-1 rounded-3xl py-7 shadow-lg text-7xl transition-all active:scale-95 disabled:opacity-60"
          style={{ backgroundColor: "#4ade80" }}
        >
          ⭕
        </button>
        <button
          onClick={() => onAnswer(false)}
          disabled={!!feedback?.show}
          className="flex-1 rounded-3xl py-7 shadow-lg text-7xl transition-all active:scale-95 disabled:opacity-60"
          style={{ backgroundColor: "#f87171" }}
        >
          ❌
        </button>
      </div>

      {/* 피드백 팝업 */}
      {feedback?.show && (
        <FeedbackPopup isCorrect={feedback.isCorrect} photo={feedback.photo} />
      )}
    </main>
  );
}

// =========================================================
// 🎉 피드백 팝업
//    - 원형 컨테이너 + backgroundPosition:"center 15%" → 얼굴 부각
//    - 이중 링 테두리 (정답=초록, 오답=빨강)
//    - CSS 꽃가루 애니메이션
//    - feedback_template.png 미사용 / styled text로 메시지 표시
// =========================================================

const CONFETTI_DATA = [
  { x:  8, y:  2, size: 11, color: "#fbbf24", round: false, rotate:  30, delay: 0.00 },
  { x: 25, y:  0, size:  9, color: "#f87171", round: true,  rotate:   0, delay: 0.10 },
  { x: 50, y:  1, size: 13, color: "#34d399", round: false, rotate:  45, delay: 0.05 },
  { x: 72, y:  0, size: 10, color: "#818cf8", round: true,  rotate: -20, delay: 0.15 },
  { x: 90, y:  3, size: 11, color: "#22d3ee", round: false, rotate:  60, delay: 0.20 },
  { x:  2, y: 22, size:  9, color: "#f9a8d4", round: true,  rotate:  15, delay: 0.08 },
  { x: 92, y: 18, size: 12, color: "#fbbf24", round: false, rotate: -45, delay: 0.12 },
  { x:  4, y: 55, size: 10, color: "#34d399", round: true,  rotate:  30, delay: 0.18 },
  { x: 93, y: 52, size:  9, color: "#f87171", round: false, rotate: -30, delay: 0.07 },
  { x: 14, y: 84, size: 11, color: "#818cf8", round: true,  rotate:   0, delay: 0.22 },
  { x: 76, y: 82, size:  9, color: "#22d3ee", round: false, rotate:  55, delay: 0.16 },
  { x: 45, y: 90, size: 12, color: "#fbbf24", round: true,  rotate: -15, delay: 0.25 },
  { x: 60, y:  3, size:  8, color: "#f9a8d4", round: false, rotate:  80, delay: 0.03 },
  { x: 38, y: 88, size: 10, color: "#f87171", round: true,  rotate:  25, delay: 0.19 },
];

function FeedbackPopup({
  isCorrect,
  photo,
}: {
  isCorrect: boolean;
  photo: string;
}) {
  const ringColor  = isCorrect ? "#16a34a" : "#dc2626";
  const glowColor  = isCorrect ? "rgba(22,163,74,0.35)"  : "rgba(220,38,38,0.35)";
  const bgAccent   = isCorrect ? "#f0fdf4" : "#fff1f2";
  const topLabel   = isCorrect ? "⭐ CORRECT ⭐" : "😢 TRY AGAIN 😢";
  const mainText   = isCorrect ? "🎉 정 답 !"    : "😅 오 답 !";
  const subText    = isCorrect ? "참 잘했어요! 👏" : "다시 도전해봐요! 💪";

  return (
    <div className="fixed inset-0 flex items-center justify-center z-50 bg-black/50">
      <div
        className="popup-enter relative flex flex-col items-center rounded-3xl shadow-2xl overflow-hidden"
        style={{ width: "min(88vw, 320px)", backgroundColor: "white", paddingBottom: 28 }}
      >
        {/* 꽃가루 */}
        {CONFETTI_DATA.map((c, i) => (
          <div
            key={i}
            className="confetti-piece"
            style={{
              position: "absolute",
              left: `${c.x}%`,
              top:  `${c.y}%`,
              width:  c.size,
              height: c.size,
              borderRadius: c.round ? "50%" : "2px",
              backgroundColor: c.color,
              transform: `rotate(${c.rotate}deg)`,
              animationDelay: `${c.delay}s`,
              zIndex: 30,
              pointerEvents: "none",
            }}
          />
        ))}

        {/* 상단 컬러 배너 */}
        <div
          className="w-full flex items-center justify-center py-3"
          style={{ backgroundColor: ringColor }}
        >
          <span className="text-white font-black text-xl tracking-widest">
            {topLabel}
          </span>
        </div>

        {/* 얼굴 부각 원형 프레임
            <img> + overflow:hidden 방식 → backgroundImage보다 안정적 */}
        <div
          style={{
            marginTop: 22,
            width: 190,
            height: 190,
            borderRadius: "50%",
            overflow: "hidden",
            border: `5px solid ${ringColor}`,
            boxShadow: `0 0 0 4px white, 0 0 0 9px ${ringColor}, 0 6px 28px ${glowColor}`,
            flexShrink: 0,
            position: "relative",
            zIndex: 10,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photo}
            alt="피드백 사진"
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              objectPosition: "center 15%", // 얼굴(위쪽) 부각
              display: "block",
            }}
          />
        </div>

        {/* 피드백 텍스트 */}
        <div
          className="flex flex-col items-center px-6 mt-5"
          style={{ zIndex: 10 }}
        >
          <p className="font-black text-4xl tracking-wide" style={{ color: ringColor }}>
            {mainText}
          </p>
          <p className="font-bold text-lg mt-2 text-center" style={{ color: "#6b7280" }}>
            {subText}
          </p>
        </div>

        {/* 하단 포인트 */}
        <div
          className="absolute bottom-0 left-0 right-0 h-2 rounded-b-3xl"
          style={{ backgroundColor: bgAccent }}
        />
      </div>
    </div>
  );
}
