
const http = require("http");
const port = process.env.PORT || 8000;
// 動物・魚のリスト（各文字2種類）
// 「ん」で終わる名前は登録しない
const animals = {
  あ: ["アリ", "アザラシ"],
  い: ["イヌ", "イカ"],
  う: ["ウサギ", "ウシ"],
  え: ["エミュー", "エイ"],
  お: ["オオカミ", "オウム"],
  か: ["カエル", "カバ"],
  き: ["キツネ", "キジ"],
  く: ["クマ", "クジャク"],
  け: ["ケラ", "ケツァール"],
  こ: ["コアラ", "コウモリ"],
  さ: ["サル", "サメ"],
  し: ["シカ", "シマウマ"],
  す: ["スズメ", "スカンク"],
  せ: ["セイウチ", "セミ"],
  そ: ["ソウシチョウ", "ソデイカ"],
  た: ["タヌキ", "タコ"],
  ち: ["チーター", "チョウザメ"],
  つ: ["ツバメ", "ツキノワグマ"],
  て: ["テナガザル", "テッポウウオ"],
  と: ["トラ", "トビ"],
  な: ["ナマケモノ", "ナマズ"],
  に: ["ニワトリ", "ニホンザル"],
  ぬ: ["ヌートリア", "ヌマガエル"],
  ね: ["ネコ", "ネズミ"],
  の: ["ノウサギ", "ノコギリエイ"],
  は: ["ハト", "ハムスター"],
  ひ: ["ヒツジ", "ヒョウ"],
  ふ: ["フクロウ", "フェレット"],
  へ: ["ヘビ", "ヘラジカ"],
  ほ: ["ホッキョクグマ", "ホタル"],
  ま: ["マンボウ", "マレーバク"],
  み: ["ミミズ", "ミーアキャット"],
  む: ["ムササビ", "ムツゴロウ"],
  め: ["メダカ", "メンフクロウ"],
  も: ["モグラ", "モモンガ"],
  や: ["ヤギ", "ヤマネ"],
  ゆ: ["ユキヒョウ", "ユキウサギ"],
  よ: ["ヨウム", "ヨシキリ"],
  ら: ["ラッコ", "ラマ"],
  り: ["リス", "リュウグウノツカイ"],
  る: ["ルリカケス", "ルリビタキ"],
  れ: ["レッサーパンダ", "レンカク"],
  ろ: ["ロバ", "ロブスター"],
  わ: ["ワニ", "ワラビー"]
};

const kanaList = Object.keys(animals);

const usedAnimals = new Set();

let game = null;

const random = arr =>
  arr[Math.floor(Math.random() * arr.length)];

const TURN_TIME = 15000;

// カタカナをひらがなに統一
function normalize(text) {
  return text
    .trim()
    .replace(/[ァ-ン]/g, c =>
      String.fromCharCode(c.charCodeAt(0) - 0x60)
    )
    .replace(/[\s　]/g, "");
}

// 末尾の文字を取得
// 「ー」で終わる場合は、その直前の文字を取得

function lastKana(text) {
  const chars = normalize(text);

  let index = chars.length - 1;

  // 長音「ー」は直前の文字を使用
  while (index >= 0 && chars[index] === "ー") {
    index--;
  }

  if (index < 0) return "";

  let kana = chars[index];

  // 濁音・半濁音を清音に変換
  const dakuten = {
    が: "か", ぎ: "き", ぐ: "く", げ: "け", ご: "こ",
    ざ: "さ", じ: "し", ず: "す", ぜ: "せ", ぞ: "そ",
    だ: "た", ぢ: "ち", づ: "つ", で: "て", ど: "と",
    ば: "は", び: "ひ", ぶ: "ふ", べ: "へ", ぼ: "ほ",
    ぱ: "は", ぴ: "ひ", ぷ: "ふ", ぺ: "へ", ぽ: "ほ"
  };

  return dakuten[kana] || kana;
}


// 架空の動物を生成（3～4文字）
function generateFakeAnimal(firstKana) {
  const length = Math.random() < 0.5 ? 3 : 4;

  let result = firstKana;

  while (result.length < length) {
    result += random(kanaList);
  }

  return result;
}
function toKatakana(str) {
  return str.replace(/[ぁ-ゖ]/g, ch =>
    String.fromCharCode(ch.charCodeAt(0) + 0x60)
  );
}
// サーバーの回答
function serverAnswer(kana) {
  const available = (animals[kana] || [])
    .filter(a => !usedAnimals.has(a));

  // 80%で実在する動物・魚
  if (available.length > 0 && Math.random() < 0.8) {
    const answer = random(available);

    usedAnimals.add(answer);

    return {
      animal: answer,
      fake: false
    };
  }

  // 20%またはリスト枯渇時は架空の名前
  return {
    animal: toKatakana(generateFakeAnimal(kana)),
    fake: true
  };
}

// ゲーム終了
function gameOver(res, message) {
  game = null;

  return send(res, {
    ok: false,
    gameOver: true,
    message
  });
}

// HTTPレスポンス
function send(res, data, status = 200) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8"
  });

  res.end(JSON.stringify(data));
}

// リクエストボディ取得
function getBody(req) {
  return new Promise(resolve => {
    let body = "";

    req.on("data", chunk => body += chunk);

    req.on("end", () => {
      try {
        resolve(JSON.parse(body || "{}"));
      } catch {
        resolve({});
      }
    });
  });
}

// HTML
const html = `
<!DOCTYPE html>
<html lang="ja">

<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">

<title>動物・魚しりとり</title>

<style>
body {
  font-family: sans-serif;
  max-width: 500px;
  margin: 40px auto;
  padding: 20px;
  text-align: center;
  background: #f8f9fa;
}

h1 {
  margin-bottom: 30px;
}

#timer {
  font-size: 42px;
  font-weight: bold;
  margin: 20px;
  color: #e74c3c;
}

#animal {
  font-size: 30px;
  font-weight: bold;
  margin: 25px;
}

#message {
  min-height: 50px;
  margin: 20px;
  font-weight: bold;
  font-size: 18px;
}

input {
  padding: 12px;
  font-size: 18px;
  width: 60%;
}

button {
  padding: 12px 20px;
  font-size: 17px;
  margin: 8px;
  cursor: pointer;
  border: none;
  border-radius: 6px;
}

#submit {
  background: #3498db;
  color: white;
}

#call {
  background: #e74c3c;
  color: white;
}

#restart {
  background: #2ecc71;
  color: white;
}

button:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

#history {
  margin-top: 30px;
  text-align: left;
  line-height: 1.8;
}
</style>
</head>

<body>

<h1>🐻 動物・魚しりとり 🐟</h1>
<h3>ルール</h3>
<h5>時間内に答えてね　たまに架空の生き物を答えるよ　見抜いても勝ち！</h5>

<div id="timer">15</div>

<div id="message">
ゲームを開始してください
</div>

<div id="animal"></div>

<div>
  <input
    id="answer"
    placeholder="動物・魚の名前"
    disabled
  />

  <button
    id="submit"
    onclick="submitAnswer()"
    disabled
  >
    回答
  </button>
</div>

<div>
  <button
    id="call"
    onclick="callBluff()"
    disabled
  >
    嘘つき！
  </button>
</div>

<div>
  <button
    id="restart"
    onclick="startGame()"
  >
    ゲーム開始 / リスタート
  </button>
</div>

<div id="history">
  <b>ゲーム履歴</b>
  <div id="historyList"></div>
</div>

<script>
let timer;
let remaining = 15;
let playing = false;
let canCall = false;

const message = document.getElementById("message");
const animal = document.getElementById("animal");
const input = document.getElementById("answer");
const submitButton = document.getElementById("submit");
const callButton = document.getElementById("call");
const timerElement = document.getElementById("timer");
const historyList = document.getElementById("historyList");

function addHistory(text) {
  const div = document.createElement("div");
  div.textContent = text;
  historyList.appendChild(div);
}

// ゲーム終了
function setGameOver(text) {
  clearInterval(timer);

  playing = false;
  canCall = false;

  message.textContent = text;

  input.disabled = true;
  submitButton.disabled = true;
  callButton.disabled = true;

  timerElement.textContent = "終了";
}

// タイマー開始
function startTimer() {
  clearInterval(timer);

  remaining = 15;
  timerElement.textContent = remaining;

  timer = setInterval(async () => {
    remaining--;

    timerElement.textContent = remaining;

    if (remaining <= 0) {
      clearInterval(timer);

      const res = await fetch("/api/timeout", {
        method: "POST"
      });

      const data = await res.json();

      setGameOver(data.message);
    }
  }, 1000);
}

// ゲーム開始
async function startGame() {
  clearInterval(timer);

  const res = await fetch("/api/start", {
    method: "POST"
  });

  const data = await res.json();

  playing = true;
  canCall = false;

  historyList.innerHTML = "";

  animal.textContent = "最初の文字：" + data.kana;

  message.textContent =
    "「" + data.kana + "」から始まる動物・魚を答えてください！";

  input.disabled = false;
  submitButton.disabled = false;
  callButton.disabled = true;

  input.value = "";
  input.focus();

  startTimer();
}

// ユーザーの回答
async function submitAnswer() {
  if (!playing || !input.value.trim()) return;

  const userAnswer = input.value.trim();

  // 連打防止
  submitButton.disabled = true;

  const res = await fetch("/api/answer", {
    method: "POST",

    headers: {
      "Content-Type": "application/json"
    },

    body: JSON.stringify({
      animal: userAnswer
    })
  });

  const data = await res.json();

  if (!data.ok) {
    if (data.gameOver) {
      setGameOver(data.message);
    } else {
      message.textContent = data.message;
      submitButton.disabled = false;
    }

    return;
  }

  clearInterval(timer);

  addHistory("あなた：" + userAnswer);
  addHistory("ぼく：" + data.animal);

  // サーバーが「ん」で終わった場合
  if (data.serverLose) {
    animal.textContent = "ぼく：" + data.animal;

    setGameOver("ぼくの負け！「ん」で終わっちゃった！");
    return;
  }

  // 次のユーザーのターン
  animal.textContent =
    "ぼく：" + data.animal +
    " → 次は「" + data.nextKana + "」！";

  message.textContent =
    "あなたの番です！15秒以内に答えてね。";

  input.value = "";
  input.disabled = false;
  input.focus();

  playing = true;
  canCall = true;

  submitButton.disabled = false;
  callButton.disabled = false;

  startTimer();
}

// 嘘つき判定
async function callBluff() {
  if (!canCall || !playing) return;

  clearInterval(timer);

  const res = await fetch("/api/call", {
    method: "POST"
  });

  const data = await res.json();

  setGameOver(data.message);
}

// Enterキーでも回答可能
input.addEventListener("keydown", e => {
  if (e.key === "Enter") {
    submitAnswer();
  }
});

</script>

</body>
</html>
`;

// HTTPサーバー
const server = http.createServer(async (req, res) => {

  // トップページ
  if (req.method === "GET" && req.url === "/") {
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8"
    });

    return res.end(html);
  }

  // ゲーム開始
  if (req.method === "POST" && req.url === "/api/start") {
    usedAnimals.clear();

    const kana = random(kanaList);

    game = {
      kana,
      deadline: Date.now() + TURN_TIME,
      serverAnswer: null
    };

    return send(res, { kana });
  }

  // ユーザーの回答
  if (req.method === "POST" && req.url === "/api/answer") {

    if (!game) {
      return send(res, {
        ok: false,
        message: "ゲームを開始してください"
      });
    }

    // 時間切れ判定
    if (Date.now() >= game.deadline) {
      return gameOver(res, "時間切れでぼくの勝ち！また遊んでね");
    }

    const body = await getBody(req);
    const userAnimal = (body.animal || "").trim();

    if (!userAnimal) {
      return send(res, {
        ok: false,
        message: "動物・魚の名前を入力してください"
      });
    }

    const normalized = normalize(userAnimal);

    // 最初の文字の確認
    if (normalized[0] !== game.kana) {
      return send(res, {
        ok: false,
        message: "「" + game.kana + "」から始まる名前を答えてね！"
      });
    }

    const userLastKana = lastKana(userAnimal);

    // 「ん」で終わった場合
    if (userLastKana === "ん") {
      return gameOver(
        res,
        "あなたの負け！「ん」で終わっちゃった！"
      );
    }

    // 次の文字が取得できない場合
    if (!animals[userLastKana]) {
      return send(res, {
        ok: false,
        message: "次につながる文字がありません。"
      });
    }

    // サーバーの回答
    const result = serverAnswer(userLastKana);

    const serverLastKana = lastKana(result.animal);

    // サーバーが「ん」で終わる場合
    if (serverLastKana === "ん") {
      game = null;

      return send(res, {
        ok: true,
        serverLose: true,
        animal: result.animal
      });
    }

    // 次のターンへ
    game.kana = serverLastKana;

    game.serverAnswer = result;

    game.deadline = Date.now() + TURN_TIME;

    return send(res, {
      ok: true,
      animal: result.animal,
      nextKana: serverLastKana
    });
  }

  // 嘘つき判定
  if (req.method === "POST" && req.url === "/api/call") {

    if (!game || !game.serverAnswer) {
      return send(res, {
        message: "判定できる回答がありません。"
      });
    }

    // 時間切れならユーザーの負け
    if (Date.now() >= game.deadline) {
      return send(res, {
        message: "ぼくの勝ち！また遊んでね"
      });
    }

    const fake = game.serverAnswer.fake;

    game = null;

    return send(res, {
      message: fake
        ? "正解！ぼくの負け！架空の動物でした！"
        : "残念！ぼくの勝ち！実在する動物でした！"
    });
  }

  // 時間切れ
  if (req.method === "POST" && req.url === "/api/timeout") {
    return gameOver(res, "時間切れでぼくの勝ち！また遊んでね");
  }

  send(res, {
    message: "Not Found"
  }, 404);
});

server.listen(port, () => {
  console.log("http://localhost:8000");
});
