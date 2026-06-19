import { useState, useEffect } from "react";
import {
  Monitor,
  Inbox,
  PresentationIcon,
  Server,
  KeyRound,
  Lightbulb,
  Check,
  Lock,
  AlertTriangle,
  ChevronRight,
  X,
} from "lucide-react";

/* =========================================================================
   개발자의 방탈출  ·  Developer's Escape  ·  Vertical Slice (MVP)
   - 언어: Python (MVP). 데이터 구조에 c/cpp/java 추가는 variants 채우기로 됨.
   - 퍼즐 유형: 'output'(출력 맞추기) / 'blank'(빈칸 채우기)
   - 채점: 정규화 + 허용답안 배열
   - 힌트: 단계형(3단계), 무료, 패널티 없음
   - 단서: 퍼즐 해결 시 전자패드 자리(position)별 숫자 공개
   ========================================================================= */

const ESCAPE_LENGTH = 4;

const PUZZLES = [
  {
    id: "monitor",
    label: "메인 모니터",
    icon: Monitor,
    pos: { left: "16%", top: "26%" },
    type: "output",
    position: 1,
    digit: "7",
    prompt: "메인 모니터에 코드 한 조각이 멈춰 있다. 이 코드의 출력값은?",
    code: { python: "data = [2, 5, 7, 1]\nprint(max(data))" },
    answers: { python: ["7"] },
    hints: [
      "리스트에서 '가장 큰 값'을 골라내는 게 핵심이야.",
      "max(리스트)는 리스트 원소의 최댓값을 돌려줘.",
      "max([2, 5, 7, 1]) 의 결과를 그대로 입력하면 돼.",
    ],
    successNote: "출력값 7 → 전자패드 1번째 자리는 7.",
  },
  {
    id: "drawer",
    label: "책상 서랍",
    icon: Inbox,
    pos: { left: "70%", top: "60%" },
    type: "blank",
    position: 2,
    digit: "3",
    prompt: "서랍 속 메모: AI가 짠 함수가 리스트 길이를 못 읽는다. 빈칸에 들어갈 코드는?",
    code: {
      python: 'errors = ["null", "undefined", "NaN"]\nprint(____(errors))   # 결과: 3',
    },
    answers: { python: ["len"] },
    hints: [
      "리스트의 원소가 몇 개인지 세는 내장 함수가 있어.",
      "len(리스트)는 원소의 개수를 돌려줘.",
      "빈칸에 len 만 넣으면 돼 (괄호는 이미 있음).",
    ],
    successNote: "결과 3 → 전자패드 2번째 자리는 3.",
  },
  {
    id: "whiteboard",
    label: "화이트보드",
    icon: PresentationIcon,
    pos: { left: "44%", top: "18%" },
    type: "output",
    position: 3,
    digit: "9",
    prompt: "화이트보드에 한가득진 디버깅 메모. 이 코드의 출력값은?",
    code: { python: "x = 3\nprint(x ** 2)" },
    answers: { python: ["9"] },
    hints: [
      "** 는 거듭제곱 연산자야.",
      "x ** 2 는 x의 제곱, 즉 x를 두 번 곱한 값.",
      "3의 제곱하면? 그 숫자를 입력해.",
    ],
    successNote: "출력값 9 → 전자패드 3번째 자리는 9.",
  },
  {
    id: "server",
    label: "서버 단말기",
    icon: Server,
    pos: { left: "80%", top: "30%" },
    type: "blank",
    position: 4,
    digit: "2",
    prompt: "서버 단말기의 망가진 함수. 정수 나눗셈이 되도록 빈칸을 채워라.",
    code: {
      python:
        "def divide(a, b):\n    return a ____ b\n\nprint(divide(10, 5))   # 결과: 2",
    },
    answers: { python: ["//"] },
    hints: [
      "그냥 / 를 쓰면 결과가 2.0 처럼 소수가 나와버려.",
      "파이썬에서 '몫'만 깔끔하게 구하는 연산자가 따로 있어.",
      "정수 나눗셈(몫) 연산자는 // 야. 빈칸에 // 를 넣어.",
    ],
    successNote: "결과 2 → 전자패드 4번째 자리는 2.",
  },
];

const ESCAPE_CODE = [...PUZZLES]
  .sort((a, b) => a.position - b.position)
  .map((p) => p.digit)
  .join("");

const LANGUAGES = [
  { id: "python", label: "Python", available: true },
  { id: "c", label: "C", available: false },
  { id: "cpp", label: "C++", available: false },
  { id: "java", label: "Java", available: false },
];

const normalize = (s) => (s || "").trim().replace(/\s+/g, " ").toLowerCase();

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;700&display=swap');

.de-root{
  --bg:#0c0f14; --panel:#141a22; --panel-2:#1b232d; --line:#27313d;
  --ink:#e6edf3; --muted:#8a96a6; --cyan:#36e0c4; --cyan-dim:#1d6f64;
  --alert:#ff5a4d; --alert-dim:#6e2b27; --amber:#ffb454;
  font-family:'Space Grotesk',system-ui,sans-serif;
  color:var(--ink); background:var(--bg);
  width:100%; min-height:100%; position:relative; overflow:hidden;
}
.de-mono{ font-family:'JetBrains Mono',ui-monospace,Menlo,Consolas,monospace; }
.de-scan{ position:absolute; inset:0; pointer-events:none; opacity:.06;
  background:repeating-linear-gradient(0deg,#fff 0 1px,transparent 1px 3px); }
.de-vignette{ position:absolute; inset:0; pointer-events:none;
  background:radial-gradient(120% 90% at 50% 8%, transparent 55%, rgba(255,90,77,.10) 100%); }

/* ---------- start screen ---------- */
.de-start{ position:relative; z-index:2; max-width:760px; margin:0 auto;
  padding:56px 24px 64px; }
.de-eyebrow{ color:var(--alert); letter-spacing:.32em; font-size:12px;
  font-weight:600; text-transform:uppercase; display:flex; align-items:center; gap:8px; }
.de-title{ font-size:clamp(40px,8vw,76px); font-weight:700; line-height:.98;
  margin:14px 0 6px; letter-spacing:-.02em; position:relative; }
.de-title .glitch{ color:var(--cyan); position:relative; }
.de-title .glitch::after{ content:"방탈출"; position:absolute; left:1.5px; top:0;
  color:var(--alert); mix-blend-mode:screen; opacity:.5;
  animation:deglitch 3.2s steps(2,end) infinite; }
@keyframes deglitch{ 0%,92%,100%{ transform:translate(0,0); opacity:0 }
  93%{ transform:translate(-2px,1px); opacity:.6 } 96%{ transform:translate(2px,-1px); opacity:.5 } }
.de-sub{ color:var(--muted); font-size:14px; letter-spacing:.04em; }
.de-story{ background:var(--panel); border:1px solid var(--line); border-radius:14px;
  padding:20px 22px; margin:28px 0; line-height:1.65; color:#cdd6e0; font-size:15px; }
.de-story b{ color:var(--cyan); font-weight:600; }
.de-story .warn{ color:var(--alert); font-weight:600; }

.de-langwrap{ margin:26px 0 30px; }
.de-langhead{ font-size:12px; letter-spacing:.18em; color:var(--muted);
  text-transform:uppercase; margin-bottom:12px; }
.de-langs{ display:grid; grid-template-columns:repeat(4,1fr); gap:10px; }
.de-lang{ position:relative; border:1px solid var(--line); background:var(--panel);
  border-radius:11px; padding:16px 10px; text-align:center; cursor:pointer;
  font-weight:600; font-size:15px; transition:.15s; color:var(--ink); }
.de-lang.sel{ border-color:var(--cyan); box-shadow:0 0 0 1px var(--cyan), 0 0 24px -8px var(--cyan);
  background:linear-gradient(180deg,rgba(54,224,196,.10),transparent); }
.de-lang.off{ cursor:not-allowed; color:var(--muted); opacity:.55; }
.de-lang .soon{ display:flex; align-items:center; justify-content:center; gap:4px;
  font-size:10px; letter-spacing:.06em; color:var(--muted); margin-top:5px; font-weight:500; }

.de-btn{ font-family:inherit; cursor:pointer; border:none; border-radius:11px;
  font-weight:600; transition:.15s; display:inline-flex; align-items:center;
  justify-content:center; gap:8px; }
.de-btn-primary{ background:var(--cyan); color:#06231e; padding:15px 26px; font-size:16px;
  box-shadow:0 0 30px -10px var(--cyan); width:100%; }
.de-btn-primary:hover{ filter:brightness(1.07); transform:translateY(-1px); }
.de-btn-ghost{ background:var(--panel-2); color:var(--ink); border:1px solid var(--line);
  padding:11px 18px; font-size:14px; }
.de-btn-ghost:hover{ border-color:var(--cyan); }

/* ---------- game screen ---------- */
.de-topbar{ position:relative; z-index:3; display:flex; align-items:center;
  justify-content:space-between; padding:14px 20px; border-bottom:1px solid var(--line);
  background:rgba(12,15,20,.7); backdrop-filter:blur(6px); }
.de-topbar .left{ display:flex; align-items:center; gap:12px; }
.de-tag{ font-size:11px; letter-spacing:.14em; color:var(--alert); font-weight:600;
  text-transform:uppercase; display:flex; align-items:center; gap:6px; }
.de-tag .dot{ width:7px; height:7px; border-radius:50%; background:var(--alert);
  box-shadow:0 0 0 0 var(--alert); animation:depulse 1.6s infinite; }
@keyframes depulse{ 0%{ box-shadow:0 0 0 0 rgba(255,90,77,.6) }
  70%{ box-shadow:0 0 0 9px rgba(255,90,77,0) } 100%{ box-shadow:0 0 0 0 rgba(255,90,77,0) } }
.de-progress{ font-size:13px; color:var(--muted); }
.de-progress b{ color:var(--cyan); }

.de-room{ position:relative; z-index:2; height:460px; margin:0;
  background:
    linear-gradient(180deg, rgba(255,90,77,.05), transparent 18%),
    repeating-linear-gradient(90deg,#10151c 0 78px,#0e131a 78px 80px),
    linear-gradient(180deg,#11161d 0 64%,#0a0d12 64% 100%);
  border-bottom:1px solid var(--line); overflow:hidden; }
.de-room::before{ content:""; position:absolute; left:0; right:0; top:0; height:5px;
  background:linear-gradient(90deg,transparent,var(--alert),transparent);
  opacity:.7; filter:blur(.3px); animation:destrip 4s ease-in-out infinite; }
@keyframes destrip{ 0%,100%{ opacity:.35 } 50%{ opacity:.85 } }
.de-floor{ position:absolute; left:0; right:0; bottom:0; height:36%;
  background:linear-gradient(180deg,#0b0f15,#070a0e);
  border-top:1px solid #1a222c; }

.de-hot{ position:absolute; transform:translate(-50%,-50%); cursor:pointer;
  display:flex; flex-direction:column; align-items:center; gap:7px;
  width:96px; transition:.16s; }
.de-hot .chip{ width:64px; height:64px; border-radius:14px; border:1px solid var(--line);
  background:linear-gradient(180deg,var(--panel-2),var(--panel));
  display:flex; align-items:center; justify-content:center; color:var(--cyan);
  box-shadow:0 8px 22px -14px #000; transition:.16s; }
.de-hot:hover .chip{ transform:translateY(-3px);
  border-color:var(--cyan); box-shadow:0 0 26px -8px var(--cyan); }
.de-hot .name{ font-size:12px; color:#cdd6e0; font-weight:500; letter-spacing:.02em; }
.de-hot.solved .chip{ color:#7df0c8; border-color:var(--cyan-dim);
  background:linear-gradient(180deg,rgba(54,224,196,.10),var(--panel)); }
.de-hot.solved .name{ color:var(--cyan); }
.de-hot .badge{ position:absolute; top:-6px; right:14px; width:20px; height:20px;
  border-radius:50%; background:var(--cyan); color:#06231e; display:flex;
  align-items:center; justify-content:center; }

/* keypad device (signature) */
.de-pad-anchor{ position:absolute; left:50%; bottom:18px; transform:translateX(-50%);
  z-index:4; text-align:center; }
.de-pad{ cursor:pointer; border:1px solid var(--cyan-dim); border-radius:16px;
  background:linear-gradient(180deg,#0f2925,#0a1714);
  padding:14px 22px; display:flex; align-items:center; gap:14px;
  box-shadow:0 0 40px -12px var(--cyan); transition:.16s; }
.de-pad:hover{ transform:translateY(-2px); box-shadow:0 0 50px -8px var(--cyan); }
.de-pad .pico{ width:42px; height:42px; border-radius:11px; background:rgba(54,224,196,.12);
  border:1px solid var(--cyan-dim); display:flex; align-items:center;
  justify-content:center; color:var(--cyan); }
.de-pad .pt{ text-align:left; }
.de-pad .pt .t1{ font-size:14px; font-weight:600; color:var(--cyan); }
.de-pad .pt .t2{ font-size:11px; color:var(--muted); letter-spacing:.04em; }

/* clue note */
.de-note{ position:relative; z-index:2; display:flex; align-items:center; gap:14px;
  padding:14px 20px; flex-wrap:wrap; }
.de-note .lbl{ font-size:12px; letter-spacing:.16em; text-transform:uppercase;
  color:var(--muted); }
.de-slots{ display:flex; gap:8px; }
.de-slot{ width:42px; height:50px; border-radius:9px; border:1px dashed var(--line);
  background:var(--panel); display:flex; align-items:center; justify-content:center;
  font-size:22px; font-weight:700; color:var(--muted); }
.de-slot.has{ border-style:solid; border-color:var(--cyan); color:var(--cyan);
  background:linear-gradient(180deg,rgba(54,224,196,.10),var(--panel)); }
.de-hintnote{ font-size:12px; color:var(--muted); }

/* ---------- modal ---------- */
.de-overlay{ position:fixed; inset:0; z-index:50; background:rgba(4,6,9,.74);
  backdrop-filter:blur(4px); display:flex; align-items:center; justify-content:center;
  padding:18px; }
.de-modal{ width:100%; max-width:560px; background:var(--panel);
  border:1px solid var(--line); border-radius:16px; overflow:hidden;
  box-shadow:0 30px 80px -30px #000; max-height:90vh; display:flex; flex-direction:column; }
.de-mhead{ display:flex; align-items:center; justify-content:space-between;
  padding:16px 18px; border-bottom:1px solid var(--line); }
.de-mhead .mt{ display:flex; align-items:center; gap:10px; font-weight:600; }
.de-mhead .mt .typ{ font-size:11px; letter-spacing:.1em; text-transform:uppercase;
  color:var(--cyan); border:1px solid var(--cyan-dim); border-radius:6px; padding:2px 7px; }
.de-x{ background:none; border:none; color:var(--muted); cursor:pointer; padding:4px;
  border-radius:8px; display:flex; }
.de-x:hover{ color:var(--ink); background:var(--panel-2); }
.de-mbody{ padding:18px; overflow-y:auto; }
.de-prompt{ color:#cdd6e0; line-height:1.6; margin-bottom:14px; font-size:14px; }
.de-code{ background:#0a0e13; border:1px solid var(--line); border-radius:11px;
  padding:14px 16px; font-size:13.5px; line-height:1.7; white-space:pre; overflow-x:auto;
  color:#d7e2ee; }
.de-code .blank{ color:var(--amber); background:rgba(255,180,84,.12);
  border-bottom:2px solid var(--amber); padding:0 4px; border-radius:3px; }
.de-input{ width:100%; margin-top:16px; background:#0a0e13; border:1px solid var(--line);
  border-radius:10px; padding:13px 14px; color:var(--ink); font-size:15px;
  font-family:'JetBrains Mono',monospace; outline:none; transition:.15s; }
.de-input:focus{ border-color:var(--cyan); box-shadow:0 0 0 1px var(--cyan); }
.de-feedback{ margin-top:12px; font-size:13.5px; padding:11px 13px; border-radius:9px;
  display:flex; gap:9px; align-items:flex-start; line-height:1.5; }
.de-feedback.err{ background:rgba(255,90,77,.08); border:1px solid var(--alert-dim); color:#ffb3ab; }
.de-feedback.ok{ background:rgba(54,224,196,.08); border:1px solid var(--cyan-dim); color:#9ff0d6; }
.de-hintbox{ margin-top:14px; }
.de-hint{ background:rgba(255,180,84,.06); border:1px solid rgba(255,180,84,.25);
  border-radius:9px; padding:10px 13px; font-size:13px; color:#ffd9a3; line-height:1.5;
  margin-bottom:8px; display:flex; gap:8px; }
.de-actions{ display:flex; gap:10px; padding:16px 18px; border-top:1px solid var(--line); }
.de-actions .grow{ flex:1; }

/* keypad modal digits */
.de-digits{ display:flex; gap:12px; justify-content:center; margin:8px 0 4px; }
.de-digit{ width:58px; height:70px; text-align:center; font-size:30px; font-weight:700;
  background:#0a0e13; border:1px solid var(--line); border-radius:12px; color:var(--cyan);
  outline:none; font-family:'JetBrains Mono',monospace; }
.de-digit:focus{ border-color:var(--cyan); box-shadow:0 0 0 1px var(--cyan); }
.de-shake{ animation:deshake .35s; }
@keyframes deshake{ 0%,100%{ transform:translateX(0) } 25%{ transform:translateX(-7px) }
  75%{ transform:translateX(7px) } }

/* win */
.de-win{ position:relative; z-index:2; max-width:620px; margin:0 auto; padding:70px 24px;
  text-align:center; }
.de-win .big{ font-size:clamp(36px,7vw,60px); font-weight:700; color:var(--cyan);
  letter-spacing:-.02em; }
.de-win p{ color:#cdd6e0; line-height:1.7; margin:18px 0 28px; }

@media (max-width:560px){
  .de-langs{ grid-template-columns:repeat(2,1fr); }
  .de-room{ height:420px; }
  .de-hot{ width:78px; }
}
`;

export default function App() {
  const [screen, setScreen] = useState("start"); // start | game | win
  const [language, setLanguage] = useState("python");
  const [solved, setSolved] = useState({});
  const [active, setActive] = useState(null); // puzzle id
  const [input, setInput] = useState("");
  const [feedback, setFeedback] = useState(null); // {type,msg}
  const [hintLevel, setHintLevel] = useState({}); // id -> count
  const [padOpen, setPadOpen] = useState(false);
  const [padDigits, setPadDigits] = useState(["", "", "", ""]);
  const [padErr, setPadErr] = useState(false);

  const solvedCount = Object.values(solved).filter(Boolean).length;
  const activePuzzle = PUZZLES.find((p) => p.id === active);

  const openPuzzle = (id) => {
    setActive(id);
    setInput("");
    setFeedback(null);
  };

  const submitPuzzle = () => {
    if (!activePuzzle) return;
    const ok = (activePuzzle.answers[language] || []).some(
      (a) => normalize(a) === normalize(input)
    );
    if (ok) {
      setSolved((s) => ({ ...s, [activePuzzle.id]: true }));
      setFeedback({ type: "ok", msg: `정답이다. ${activePuzzle.successNote}` });
    } else {
      setFeedback({
        type: "err",
        msg: "코드가 시스템에 거부된다. 출력/문법을 다시 확인하고, 막히면 힌트를 펼쳐라.",
      });
    }
  };

  const showHint = (id) =>
    setHintLevel((h) => ({ ...h, [id]: Math.min((h[id] || 0) + 1, 3) }));

  const submitPad = () => {
    if (padDigits.join("") === ESCAPE_CODE) {
      setScreen("win");
    } else {
      setPadErr(true);
      setTimeout(() => setPadErr(false), 400);
    }
  };

  const reset = () => {
    setScreen("start");
    setSolved({});
    setActive(null);
    setInput("");
    setFeedback(null);
    setHintLevel({});
    setPadOpen(false);
    setPadDigits(["", "", "", ""]);
  };

  return (
    <div className="de-root">
      <style>{CSS}</style>
      <div className="de-scan" />
      <div className="de-vignette" />

      {screen === "start" && (
        <StartScreen
          language={language}
          setLanguage={setLanguage}
          onStart={() => setScreen("game")}
        />
      )}

      {screen === "game" && (
        <>
          <div className="de-topbar">
            <div className="left">
              <span className="de-tag">
                <span className="dot" />
                시스템 이상 · 원인/원점 불명
              </span>
            </div>
            <div className="de-progress">
              확보한 단서 <b>{solvedCount}</b> / {ESCAPE_LENGTH}
            </div>
          </div>

          <div className="de-room">
            <div className="de-floor" />
            {PUZZLES.map((p) => {
              const Icon = p.icon;
              const done = !!solved[p.id];
              return (
                <div
                  key={p.id}
                  className={`de-hot${done ? " solved" : ""}`}
                  style={{ left: p.pos.left, top: p.pos.top }}
                  onClick={() => openPuzzle(p.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === "Enter" && openPuzzle(p.id)}
                >
                  {done && (
                    <span className="badge">
                      <Check size={13} strokeWidth={3} />
                    </span>
                  )}
                  <span className="chip">
                    <Icon size={26} strokeWidth={1.7} />
                  </span>
                  <span className="name">{p.label}</span>
                </div>
              );
            })}

            <div className="de-pad-anchor">
              <div className="de-pad" onClick={() => setPadOpen(true)}>
                <span className="pico">
                  <KeyRound size={20} />
                </span>
                <span className="pt">
                  <span className="t1">긴급 탈출 전자패드</span>
                  <span className="t2">4자리 코드를 입력해 문을 연다</span>
                </span>
                <ChevronRight size={18} color="#36e0c4" />
              </div>
            </div>
          </div>

          <div className="de-note">
            <span className="lbl">단서 노트</span>
            <div className="de-slots">
              {[1, 2, 3, 4].map((pos) => {
                const p = PUZZLES.find((q) => q.position === pos);
                const got = p && solved[p.id];
                return (
                  <div key={pos} className={`de-slot${got ? " has" : ""}`}>
                    {got ? p.digit : "•"}
                  </div>
                );
              })}
            </div>
            <span className="de-hintnote">
              사물을 조사해 버그를 해결하면 자리 숫자가 드러난다.
            </span>
          </div>
        </>
      )}

      {screen === "win" && (
        <div className="de-win">
          <div className="de-eyebrow" style={{ justifyContent: "center", color: "#36e0c4" }}>
            <Check size={14} /> 탈출 성공
          </div>
          <div className="big">문이 열렸다.</div>
          <p>
            망가진 AI 시스템 네 곳을 디버깅해 코드 <b style={{ color: "#36e0c4" }}>{ESCAPE_CODE}</b>를
            완성하고, 무사히 방을 빠져나왔다. 다음엔 — AI가 뱉은 답을 한 번 더 검증할 것.
          </p>
          <button className="de-btn de-btn-ghost" onClick={reset}>
            처음부터 다시
          </button>
        </div>
      )}

      {/* ---------- puzzle modal ---------- */}
      {activePuzzle && (
        <div className="de-overlay" onClick={() => setActive(null)}>
          <div className="de-modal" onClick={(e) => e.stopPropagation()}>
            <div className="de-mhead">
              <div className="mt">
                <span className="typ">
                  {activePuzzle.type === "output" ? "출력 맞추기" : "빈칸 채우기"}
                </span>
                {activePuzzle.label}
              </div>
              <button className="de-x" onClick={() => setActive(null)}>
                <X size={18} />
              </button>
            </div>

            <div className="de-mbody">
              <div className="de-prompt">{activePuzzle.prompt}</div>
              <CodeBlock
                code={activePuzzle.code[language]}
                isBlank={activePuzzle.type === "blank"}
              />

              {solved[activePuzzle.id] ? (
                <div className="de-feedback ok">
                  <Check size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                  <span>{`해결 완료. ${activePuzzle.successNote}`}</span>
                </div>
              ) : (
                <>
                  <input
                    className="de-input de-mono"
                    placeholder={
                      activePuzzle.type === "output" ? "출력값 입력…" : "빈칸에 들어갈 코드…"
                    }
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && submitPuzzle()}
                    autoFocus
                  />
                  {feedback && (
                    <div className={`de-feedback ${feedback.type}`}>
                      {feedback.type === "err" ? (
                        <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                      ) : (
                        <Check size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                      )}
                      <span>{feedback.msg}</span>
                    </div>
                  )}
                </>
              )}

              {(hintLevel[activePuzzle.id] || 0) > 0 && (
                <div className="de-hintbox">
                  {activePuzzle.hints
                    .slice(0, hintLevel[activePuzzle.id])
                    .map((h, i) => (
                      <div className="de-hint" key={i}>
                        <Lightbulb size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                        <span>
                          <b>힌트 {i + 1}.</b> {h}
                        </span>
                      </div>
                    ))}
                </div>
              )}
            </div>

            <div className="de-actions">
              {!solved[activePuzzle.id] && (hintLevel[activePuzzle.id] || 0) < 3 && (
                <button
                  className="de-btn de-btn-ghost"
                  onClick={() => showHint(activePuzzle.id)}
                >
                  <Lightbulb size={15} />
                  힌트 보기 ({hintLevel[activePuzzle.id] || 0}/3)
                </button>
              )}
              <span className="grow" />
              {solved[activePuzzle.id] ? (
                <button className="de-btn de-btn-ghost" onClick={() => setActive(null)}>
                  닫기
                </button>
              ) : (
                <button
                  className="de-btn de-btn-primary"
                  style={{ width: "auto" }}
                  onClick={submitPuzzle}
                >
                  제출
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ---------- keypad modal ---------- */}
      {padOpen && (
        <div className="de-overlay" onClick={() => setPadOpen(false)}>
          <div
            className={`de-modal${padErr ? " de-shake" : ""}`}
            style={{ maxWidth: 420 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="de-mhead">
              <div className="mt">
                <KeyRound size={18} color="#36e0c4" /> 긴급 탈출 전자패드
              </div>
              <button className="de-x" onClick={() => setPadOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="de-mbody">
              <div className="de-prompt">
                단서로 조합한 4자리 코드를 입력해라. 자리가 맞으면 문이 열린다.
              </div>
              <div className="de-digits">
                {padDigits.map((d, i) => (
                  <input
                    key={i}
                    id={`de-pad-${i}`}
                    className="de-digit"
                    inputMode="numeric"
                    maxLength={1}
                    value={d}
                    onChange={(e) => {
                      const v = e.target.value.replace(/\D/g, "").slice(-1);
                      setPadDigits((arr) => {
                        const next = [...arr];
                        next[i] = v;
                        return next;
                      });
                      if (v && i < 3) document.getElementById(`de-pad-${i + 1}`)?.focus();
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Backspace" && !padDigits[i] && i > 0)
                        document.getElementById(`de-pad-${i - 1}`)?.focus();
                      if (e.key === "Enter") submitPad();
                    }}
                  />
                ))}
              </div>
              {padErr && (
                <div className="de-feedback err" style={{ justifyContent: "center" }}>
                  <AlertTriangle size={16} /> 코드가 맞지 않는다. 단서를 다시 맞춰봐.
                </div>
              )}
            </div>
            <div className="de-actions">
              <span className="grow" />
              <button
                className="de-btn de-btn-primary"
                style={{ width: "auto" }}
                onClick={submitPad}
              >
                코드 입력 · 문 열기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StartScreen({ language, setLanguage, onStart }) {
  return (
    <div className="de-start">
      <div className="de-eyebrow">
        <AlertTriangle size={14} /> EMERGENCY · SYSTEM CORRUPTED
      </div>
      <h1 className="de-title">
        개발자의 <span className="glitch">방탈출</span>
      </h1>
      <div className="de-sub de-mono">Developer's Escape — buggy AI containment</div>

      <div className="de-story">
        검증 한 번 없이 AI에 모든 걸 맡긴 개발자. AI가 뱉은 <span className="warn">잘못된 정보</span>가
        방 안의 모든 시스템에 버그를 심었고, 문이 잠겼다. <b>퇴근도 잠도 없다.</b> 원하는 건 오직
        하나 — <b>긴급 탈출 전자패드</b>. 곳곳에 흩어진 망가진 코드를 디버깅해 4자리 코드를 알아내고,
        시간이 다 가기 전에 빠져나가라.
      </div>

      <div className="de-langwrap">
        <div className="de-langhead">주력 언어 선택</div>
        <div className="de-langs">
          {LANGUAGES.map((l) => (
            <div
              key={l.id}
              className={`de-lang${language === l.id ? " sel" : ""}${
                l.available ? "" : " off"
              }`}
              onClick={() => l.available && setLanguage(l.id)}
            >
              {l.label}
              {!l.available && (
                <span className="soon">
                  <Lock size={10} /> 곧 추가
                </span>
              )}
            </div>
          ))}
        </div>
      </div>

      <button className="de-btn de-btn-primary" onClick={onStart}>
        탈출 시작 <ChevronRight size={18} />
      </button>
    </div>
  );
}

function CodeBlock({ code, isBlank }) {
  // 빈칸(____)을 강조 표시
  if (isBlank && code.includes("____")) {
    const parts = code.split("____");
    return (
      <pre className="de-code de-mono">
        {parts.map((seg, i) => (
          <span key={i}>
            {seg}
            {i < parts.length - 1 && <span className="blank">____</span>}
          </span>
        ))}
      </pre>
    );
  }
  return <pre className="de-code de-mono">{code}</pre>;
}
