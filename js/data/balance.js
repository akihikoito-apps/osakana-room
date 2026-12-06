// 数値の決まり（企画・図鑑係）。ゲーム係の sim.js はここだけを見て計算する。
// 変化量はすべて「ゲーム内1時間あたり（perHour）」。sim.tick(state, gameMinutes) では × gameMinutes / 60 する。
// 計算の手順は docs/仕様_v0.1.md の「2. 数値の変化」に書いた。数値を変えるときはこのファイルだけ直す。

// ---------------- 時間 ----------------
export const TIME = {
  stopDuringTutorial: true,    // チュートリアル中は 時計を とめる（よむのが ゆっくりな子のため）
  realSecPerGameDay: 600,      // ゲームの1日 ＝ 現実10分
  realSecPerGameHour: 25,      // 600 / 24
  gameMinPerRealSec: 2.4,      // 1440 / 600
  dayStartHour: 6,             // ゲーム開始の時刻（はじめて遊んだときの時計 6:00）
};

// ---------------- はじめの状態 ----------------
export const START = {
  coins: 200,                  // 最初の所持コイン
  roomTemp: 20,                // へやの温度（v0.1 はずっと 20ど）
  waterTemp: 20,               // 水槽の水温
  clean: 100,                  // きれいさ
  air: 70,                     // くうき
  leftover: 0,                 // たべのこし（こ）
  fish: { onaka: 60, health: 80, mood: 60, natsuki: 0 },   // 買ったばかりの魚
};

// ---------------- すいそう ----------------
export const TANK = {
  capacity: 6,                 // 魚の space の合計がこれまで（メダカ6ぴき、キンギョ3びき、エビは12ひき）
  fishMax: 6,                  // （v0.3）かい いがい（さかな・エビ）は 6ぴき まで。space ≤ capacity と 両方 まもる（本人の「6ぴき」）
  snailMax: 2,                 // （v0.3）かい は space に 入れず、これとは べつに 2ひき まで（かわ・うみ どちらの すいそうも）
};

// ---------------- すいおん ----------------
export const TEMP = {
  towardRoomPerHour: 0.5,      // ヒーターなし：へやの温度に むけて 1じかんに 0.5ど 近づく
  // ヒーターあり：items.js heater.effect（25ど に むけて 1ど/じかん）
  bestRange: 2,                // best ± 2ど 以内 ＝「ぴったり」
  farOut: 3,                   // min/max から 3ど 以上はずれたら「とても さむい／あつい」
};

// ---------------- きれいさ（0〜100） ----------------
export const CLEAN = {
  basePerHour: -0.3,           // なにもしなくても すこし よごれる
  perSpacePerHour: -0.4,       // 魚の space 1 あたり（キンギョは space 2 なので -0.8）
  perLeftoverPerHour: -1.5,    // たべのこし 1こ あたり
  leftoverMax: 5,              // たべのこし は 5こ まで たまる
  cleanerIds: ['corydoras', 'albino_corydoras', 'minami_shrimp', 'red_bee_shrimp', 'skunk_shrimp', 'yamato_shrimp', 'peppermint_shrimp', 'white_socks'],  // v0.2 で スカンク、v0.4 で ヤマト・ペパーミント・ホワイトソックスを 足した（かい は SNAIL）
  cleanerLeftoverPerHour: 0.125, // そうじやの魚 1ぴきで たべのこし を 8じかんで 1こ たべる
  wastePerSpacePerHour: 0.025, // そこの ごみ（ふん）：魚の space 1 あたり。6ぴきで 1日に 3〜4こ（v0.4 で 0.04→0.025）
  wasteMax: 9,                 // そこの ごみ は 9こ まで（3D の ごみの かずと おなじ）
  perWastePerHour: -0.1,       // ごみ 1こ あたり きれいさ が すこし はやく へる
  scoopClean: 0,               // 「そうじ」（あみで たべのこしを すくう）：たべのこし 0 にするだけ（きれいさ は ふえない。コインも なし）
  // フィルターは よごれる はやさ（basePerHour＋perSpace＋perLeftover の合計）を filter.effect.dirtMultiplier 倍（0.5）にする
  // みずくさ・みずかえ の量は items.js の effect
};

// ---------------- くうき（0〜100） ----------------
export const AIR = {
  naturalPerHour: 0.6,         // 水面から 入る くうき（くうき が naturalCap より下のときだけ）
  naturalCap: 60,
  perSpacePerHour: -0.5,       // 魚の space 1 あたり
  // ブクブク +3、フィルター +0.5、みずくさ 1こ +0.8（ライトで 1.5ばい）は items.js
};

// ---------------- おなか（魚ごと、0〜100） ----------------
export const HUNGER = {
  perHour: -3.5,               // × fish.appetite（メダカ -2.8、キンギョ -3.85、エビ -1.75）
  full: 90,                    // これ以上は たべない。全員が full 以上なら えさボタンは「みんな おなか いっぱい」と出して えさを おとさない
  rewardBelow: 80,             // これより すいている魚が たべたら「えさやり」の ごほうび・なつき の対象
  // 1回の えさやりで 1ぴき1回だけ おなか += items.js の food_flake.effect.fill（30）。上限 100
  leftoverIfHalfFull: 0.5,     // えさを おとした とき、たべなかった（full 以上の）魚が 半分以上 いたら たべのこし +0.5
  feedLockRealSec: 5,          // えさボタンを おしてから 5びょうは おせない（1回の えさやり）
};

// ---------------- けんこう（魚ごと、10〜100） ----------------
export const HEALTH = {
  min: 10,                     // ぜったいに これより下がらない（死なない）
  max: 100,
  weak: 40,                    // これより下 ＝「げんきが ない」（よわっている）
  good: 70,                    // これ以上 ＝「げんき」
  // 1じかんごとに 下の「わるいこと」を足す（いちばん重いものだけでなく、ぜんぶ足す）
  bad: {
    tempOut: -2,               // すいおん が min〜max の そと
    tempFarOut: -3,            // TEMP.farOut 以上 はずれ（tempOut の かわりに）
    dirty: -1.5,               // きれいさ < fish.cleanMin
    veryDirty: -3,             // きれいさ < 20（dirty の かわりに）
    airLow: -2,                // くうき < 30
    airVeryLow: -3,            // くうき < 15（airLow の かわりに）
    starving: -1.5,            // おなか < 10
    nigate: 0,                 // にがて は けんこう に えいきょう しない（v0.1 は 魚を てばなせないので、なおせない ことで よわらせない）。ごきげん だけ
  },
  badCapPerHour: -3,           // わるいこと の合計は 1じかんに -3 まで
  recoverPerHour: 4,           // わるいことが 1つも ない（10→40 は 7.5じかん＝3ぷん）
  recoverBestPerHour: 6,       // さらに「ぜんぶ ぴったり」（下の best の条件）
  best: { clean: 70, air: 50, onaka: 30 },  // ＋すいおん が ぴったり（best ± 2）
};

// ---------------- ごきげん（魚ごと、0〜100） ----------------
// 目標値 target を計算して、1じかんに approachPerHour ずつ近づける
export const MOOD = {
  base: 50,
  approachPerHour: 5,
  temp: { best: 15, ok: 0, out: -20 },          // ぴったり／はんい内／はんい外
  clean: { high: 70, highBonus: 10, low: 40, lowPenalty: -15 },
  air: { high: 50, highBonus: 5, low: 30, lowPenalty: -15 },
  onaka: { high: 50, highBonus: 5, low: 20, lowPenalty: -15 },
  likePerDecor: 5, likeMax: 15,                 // すきな飾り 1しゅるい +5（さいだい +15）
  friendPerMate: 5, friendMax: 10,              // なかよし（相性2）の あいて 1ぴき +5（さいだい +10）
  nigatePerMate: -10, nigateMin: -20,           // にがて（相性0）の あいて 1ぴき -10（ごうけい -20 まで）
  light: 5,                                     // ライトが ある（items.js light.effect.moodBonus と同じ）
  happy: 70,                                    // これ以上 ＝「ごきげん」
  sad: 30,                                      // これより下 ＝「しょんぼり」
};

// ---------------- なつき（魚ごと、0〜100） ----------------
export const BOND = {
  feed: 2, feedPerDay: 5,        // おなか < 80（HUNGER.rewardBelow）の ときに たべた：+2（1日 5かい まで）
  pet: 1, petPerDay: 5,          // 魚を タップ（なでる）：+1（1日 5かい まで、おなじ魚は 30びょう あける）
  petCooldownRealSec: 30,
  waterChange: 1, waterChangePerDay: 2, // みずかえ（きれいさ < 85 の とき）：全員 +1
  // なつき は へらない（つみかさねた なかよしを うしなわせない）
  heartStep: 20,                 // ハート1こ ＝ 20（0〜5こ で見せる）
};

// ---------------- なかよし（魚ごと、相性表から毎回計算） ----------------
export const NAKAYOSHI = {
  value: { 0: 20, 1: 60, 2: 100 },   // いっしょの すいそうの あいて全員の 平均
  alone: 50,                          // 1ぴきだけ
  aloneSchool: 40,                    // 1ぴきだけで swim.school: true の魚（ヒント「なかまが ほしい」）
  // 同じ種類どうしも 相性表で数える（'medaka|medaka' など）
};

// ---------------- 成長 ----------------
// 「そだち」ゲージ（時間）を ためていく つみあげ式。日ごとの 合格・不合格は ない。へらない。
export const GROW = {
  goodHour: { onaka: 20, health: 60, tempInRange: true },  // よい時間：おなか≥20 かつ けんこう≥60 かつ すいおんが min〜max の 1じかん ＝ +1
  feedBonusHours: 2,             // えさを たべて おなかが ふえた とき +2（えさで ぐんぐん そだつ）
  feedBonusPerDay: 4,            // えさの ボーナスは 1日 4かい まで
  hoursPerGrowDay: 20,           // fish.growDays の 1日 ＝ ゲージ 20じかん ぶん
  // stage 0→1 は growDays[0]×20、1→2 は そこから さらに growDays[1]×20
  // 例：メダカ [2,4] → おとな まで 40、ビッグ まで さらに 80（よく せわすると 1日に 約30 たまる → おとな 約13ぷん、ビッグ さらに 約27ふん）
};

// ---------------- コイン ----------------
export const COIN = {
  care: {
    feed:        { coin: 12, perDay: 4 },  // v0.5 で 6→12。その えさやりで、おなか < 80 の魚が 1ぴき以上 たべた
    waterChange: { coin: 20, perDay: 3, cleanBelow: 85 },  // v0.5 で 10→20。みずかえ前の きれいさ < 85
    // そうじ は コイン なし（わざと よごす ことで かせげないように）
  },
  pet: { chance: 0.3, coin: 6, perDay: 8 },   // v0.4：なでて ハートが 出たとき 30% で +6（v0.5 で 3→6 に 2ばい）（ハートの まち時間が あるので れんだ では ふえない。1日 8かい まで）
  careDailyCap: 100,             // お世話で もらえるのは 1日 100 まで（v0.5 で コインと いっしょに 50→100）（つぎの日 6:00 に もどる）
  thanks: {
    chancePerHour: 0.15,         // 条件を みたす魚 1ぴきごと、1じかんに 15%（v0.4 で 10%→15%）
    need: { health: 70, mood: 70, onaka: 40 },
    coinBase: 8, coinPerRarity: 2,   // 8 + 2×レアど（メダカ 10、レッドビー 16）
    perFishPerDay: 1,
    perTankPerDay: 4,
    minGapHours: 2,              // すいそう全体で つぎの ありがとう まで 2じかん あける
    guaranteeHours: 12,          // その日 条件を ごうけい 12じかん みたして まだ ありがとう していない魚は、かならず ありがとう（運が わるくて 0 の日を なくす）
  },
  max: 99999,                    // もてる コインの 上限
};

// ---------------- 魚のリアクション ----------------
export const REACTION = {
  petCooldownRealSec: 3,         // おなじ魚を つづけて タップしても 3びょうに 1かい
  idleEveryHours: 4,             // ごきげん ≥ 80 の魚が いれば 4じかんに 1かい、1ぴきが jump か spin
  sadEveryHours: 3,              // おなか < 30 か ごきげん < 30 の魚は 3じかんに 1かい sad
  sleepyEveryHours: 5,           // けんこう < 40 の魚は 5じかんに 1かい sleepy（「すこし やすんでいるよ」）
  nightSleepy: { from: 22, to: 6, chancePerHour: 0.2 },  // よる（22じ〜6じ）は ときどき sleepy
};

// ---------------- 画面に出す ことば（数値 → 3だんかい の かお） ----------------
// 小さい子には数字より かお（にこにこ／ふつう／しょんぼり）＋ みじかい ことば で見せる。
// いつも出すのは きほんの 4つ（すいおん・きれいさ・くうき・おなか）。けんこう・ごきげん・なつき・なかよし は 魚を タップしたとき。
// 数字（0〜100）は 図鑑の「くわしく」だけ。すいおん は「25ど」と 数字も出してよい。
export const LABELS = {
  temp:   { good: 'ちょうどいい', ok: 'まあまあ', cold: 'さむい', hot: 'あつい' },
  clean:  { good: 'ピカピカ', ok: 'ふつう', bad: 'よごれてる', goodMin: 70, okMin: 40 },
  air:    { good: 'たっぷり', ok: 'ふつう', bad: 'すくない', goodMin: 50, okMin: 30 },
  onaka:  { good: 'たりてる', ok: 'すこし すいた', bad: 'ぺこぺこ', goodMin: 70, okMin: 30, full: 'おなか いっぱい' },
  health: { good: 'げんき', ok: 'ふつう', bad: 'げんきが ない', goodMin: 70, okMin: 40 },
  mood:   { good: 'ごきげん', ok: 'ふつう', bad: 'しょんぼり', goodMin: 70, okMin: 30 },
  nakayoshi: { good: 'なかよし', ok: 'ふつう', bad: 'にがて', goodMin: 80, okMin: 40 },
  stage: ['ちびっこ', 'おとな', 'ビッグ'],
};

// ================================================================
// v0.2 で 足したもの（くわしくは docs/仕様_v0.2.md）
// ================================================================

// ---------------- 解放（あたらしい すいそう・さかなが おみせに ならぶ） ----------------
export const UNLOCK = {
  tank6: {
    tankIndex: 0,              // 1つめの すいそう（state.tanks[0]）を 見る
    count: 6,                  // その すいそうの 生きもの（さかな・エビ・かい）の 数が 6 以上
    counts: 'creatures',       // space ではなく 1ぴき＝1 で 数える（エビ・かいも 1）
    orFull: true,              // または その すいそうが いっぱい（space の合計 ≥ TANK.capacity）でも たっせい。
                               // キンギョ・エンゼル（space 2）で うまって 6ぴきに とどかない「つみ」を ふせぐ（v0.2 は 魚を てばなせない）
    permanent: true,           // いちど たっせいしたら、あとで へっても もどさない（state.unlocks.tank6 = ゲームの日）
    // たっせい したとき 大きな字で 出す（2まい。タップで つぎへ）
    banner: [
      'うみの すいそうが かえるように なったよ！ おみせで 1000コイン だよ。',
      'あたらしい さかなや かい、かわの すいそうも おみせに ふえたよ！',
    ],
    // まだの とき、お店の かぎつき カードに 出す
    lockedLine: '1つめの すいそうに 6ぴき いると あえるよ（エビも かいも かぞえるよ）',  // その下に「4／6」の ように いまの かずも 出す
  },
  // v0.6 ぼうけん（ぼうけん係）：これまでに あつめた ハート（heartsTotal）が 300 で ひらく。しらべるのは js/adventure.js
  // （state.unlocks.adventure ＝ その日。いけの すいそう tank_pond の unlock にも つかう）
  adventure: { heartsTotal: 300 },
  // v0.11 しんかい たんけん係：もっている すいそう（へや＋そうこ・ゆめ こみ）が 6つで しんかい と さかな レースが どうじに ひらく。しらべるのは js/deep.js
  // （state.unlocks.deep ＝ その日。しんかいの すいそう tank_deep の unlock にも つかう。state.unlocks.race ＝ レース。まえに はしった 人は そのまま）
  deep: { tanks: 6 },
  race: { tanks: 6 },
};

// ---------------- すいそう ----------------
export const TANKS = {
  max: 6,                      // へやに おける すいそうの 数（はじめの 1つを ふくむ）
  // 値段は items.js の tank_fresh（800）・tank_salt（1000）。なんこめでも おなじ ねだん
  // かった すいそうは items.js の includes（ヒーター・ブクブク）が 入った じょうたいで はじまる
  newTank: { temp: 25, clean: 100, air: 70, leftover: 0 },   // ヒーターつきなので はじめから 25ど
  // 1つの すいそうの 中身の 上限は TANK.capacity（6）の まま
};

// ---------------- すいそうが ふえたときの コイン ----------------
// お世話の 回数の 上限（COIN.care の perDay）は すいそう ごと。
// 1日の お世話コインの 合計上限は すいそうが ふえると すこし ふえる。
export const MULTI_TANK = {
  careDailyCapPerExtraTank: 50,  // 生きものが いる すいそうが 2つめ いこう 1つ ふえるごとに +50（6つで 100+250=350。v0.5 で 2ばい）。からの すいそうは 数えない
  thanksAllTanksBase: 4,         // ありがとう は すいそう ごとに 1日4かい（COIN.thanks.perTankPerDay）、
  thanksAllTanksPerExtra: 3,     // ぜんぶで 1日「4 + 3 ×（生きものが いる すいそう − 1）」かい まで（6つで 19）
  emptyTankNoCareCoin: true,     // 生きものが いない すいそうの みずかえ・えさ は コイン なし
  // ありがとう の さいてい 2じかん あける（COIN.thanks.minGapHours）は すいそう ごと
};

// ---------------- かい（貝） ----------------
export const SNAIL = {
  cleanPerHour: 0.15,          // かい 1ぴきで きれいさ +0.15/時間（こけを たべる）
  algaeEaterIds: ['otocinclus'], // かい でなくても こけを たべる 生きもの（cleanPerHour だけ おなじ ように 足す）
  leftoverPerHour: 0.06,       // かい 1ぴきで たべのこし −0.06/時間
  // かい は space 0.5。なつき・ごきげん・ありがとう は ほかの 生きものと おなじ
};

// ---------------- ハート（なでて もらう。v0.2 は ためるだけ） ----------------
export const HEART = {
  perPet: 1,                   // 魚を タップして もらえる ハート
  perFishEveryGameMinutes: 72, // おなじ 魚からは ゲーム内72ふん（現実30びょう。なつき の まち時間と おなじ）に 1こ まで
  showReadyMark: true,         // いま ハートを くれる 魚の 上に 小さな キラキラハートを うかべる（むだな れんだを ふせぐ）
  perDay: 20,                  // 1日（6:00 から）ぜんぶの すいそう あわせて 20こ まで。あとは なでても なつき・リアクション だけ
  doneLine: 'きょうの ハートは いっぱい！ また あしたね',   // 20こに なった とき 1かいだけ ふきだし。あとは カウンターに「20／20」
  restLine: 'いまは やすんでいるよ',               // けんこう < 40 の 魚を なでた とき
  need: { health: 40 },        // げんきが ない 魚（けんこう < 40）からは もらわない（よわっている 魚を つつかせない）
  react: 'heart',              // もらえた ときは なつき に かかわらず aq.react(uid, 'heart')、カウンターに「+1」が とんでいく
  max: 99999,
  // 餌を たべた ときに 水槽が 自動で 出す ハートは 数えない
};

// ---------------- そうじ（あみで すくう アニメ） ----------------
export const SCOOP = {
  animRealSec: 2.0,            // あみの アニメの ながさ（現実の びょう）
  applyAt: 'end',              // たべのこし を 0 に するのは アニメの おわり
  lockOtherCare: true,         // アニメ中は えさ・みずかえ・そうじ ボタンを おせない（時計・魚は ふつうに うごく）
  allowWhenEmpty: true,        // たべのこし 0 でも アニメは できる（コイン・きれいさ・ミッションの かぞえ は なし）
};

// ---------------- お店の 見出し・すいそうの よびかた（v0.2） ----------------
export const SHOP_TABS = [           // 魚タブの中を この じゅんの 見出しに わける（fish.kind）
  { kind: 'fish', label: 'さかな' },
  { kind: 'shrimp', label: 'エビ' },
  { kind: 'snail', label: 'かい' },
];
export const WATER_LABELS = { fresh: 'かわの すいそう', salt: 'うみの すいそう' };   // 色だけに たよらず かわ・なみ の えも そえる
export const HEART_LABEL = 'ハート';  // カウンターの よびかた（数字と ハートの え）

// ================================================================
// v0.3 で 足したもの（くわしくは docs/仕様_v0.3.md）
// ================================================================

// ---------------- おんど ダイヤル（ヒーター ＋ クーラーファン） ----------------
// ヒーターと ファンが 両方 入っている すいそうだけ、すいそうの がめんに ダイヤルが 出る。
export const THERMO = {
  steps: [
    { id: 'cool', label: 'すずしい', temp: 23 },     // キンギョ・レッドビー・ミナミヌマエビ が「とても ぴったり」
    { id: 'normal', label: 'ふつう', temp: 25 },     // はじめは これ（ヒーターだけ と おなじ）。いまの 全種で あんぜん
    { id: 'warm', label: 'あたたかい', temp: 27 },   // ベタ・エンゼル・ドワーフグラミー・うみの さかな が「とても ぴったり」
  ],
  perfectRange: 1,             // |すいおん − best| ≤ 1 ＝「とても ぴったり」。どの すいそうでも ごきげん の 目標値 +5（MOOD.temp.best の +15 に 足す）
  perfectMood: 5,              // ダイヤルで 魚に あわせると とくを する（25ど の ままでも best 24〜26 の 魚は もらえる）
  defaultStep: 'normal',
  perHour: 1,                  // ダイヤルの 温度に むけて 1じかんに 1ど（行きすぎない）
  safeOnly: true,              // その すいそうの 生きもの（かい も）の だれかが はんい外に なる だんは えらべない（灰色）。'normal'（25ど）は いまの 全種で あんぜん
  resetOnUnsafe: true,         // あとから 入った 魚に あわない だんに なっていたら 'normal' に もどして THERMO_LINES.reset
  // ヒーターだけ：25ど（v0.1 どおり）。ファンだけ：なにも しない（ヒーターと いっしょに はたらく。さむく しすぎない ため）。どちらも なし：へやの温度
};

// ---------------- きれいさ の さいてい の よごれ（v0.3） ----------------
// 器具・水草・ライブロック・かい を たくさん 入れても、さかな・エビが いる すいそうは 1じかんに 0.4 は よごれる
// （ずっと 100 の ままで みずかえ の 出番と コインが なくなる のを ふせぐ。v0.1 の すいそうにも かかる）
export const CLEAN_FLOOR = { minNetDirtPerHour: 0.4 };   // 「きれいさ の 1じかんの へんか」の 上限が −0.4（みずかえ・そうじ は べつ）

// ---------------- ビタミン（food_vitamin） ----------------
export const VITAMIN = {
  perTankPerDay: 1,            // 1つの すいそうに 1日1かい まで（6:00 で もどる）
  usesPerBuy: 5,               // 1つ かうと 5かいぶん（items.js uses と おなじ）。もてるのは 5かいぶん まで
  eatEvenIfFull: true,         // おなか ≥ 90 でも たべる（べつばら）。たべのこし は できない。おなか は ふえない（ふつうの えさの たのしみを のこす）
  effect: {                    // 1かい たべたときに 足す（けんこう は 100 まで）
    love: { health: 15, growHours: 6, mood: 10, natsuki: 3, react: ['jump', 'heart'] },  // だいすき：jump の 1びょうご heart
    ok:   { health: 10, growHours: 4, mood: 5,  natsuki: 1, react: ['happy'] },
    dislike: { react: ['turn'] },   // たべない。ぷいっと そっぽを むく（aq.react の 'turn'。まだ 無ければ 何も しない）。数値は かわらない
  },
  // そだち の +growHours は GROW.feedBonusPerDay（ふつうの えさの ボーナス 1日4かい）とは べつ枠
  // ふつうの えさの かわりには ならない：えさやり の コイン・なつき・ミッション feed には 数えない
  // すいそうの 魚が ぜんぶ dislike なら ボタンを おしても おとさない（へらない）。VITAMIN_LINES.allDislike を 出す
};

// ================================================================
// v0.6 ぼうけん（ぼうけん係）。しくみは js/adventure.js、画面は js/ui/adventure.js
// ================================================================

// ---------------- 水の しゅるい ----------------
// t.water は この キーの どれか。items＝その すいそうに 入れられる 飾り・器具の water（items.js）。
// 「salt か それ以外」の 2つだけの 書きかたは しない。ここを 見る（sim.waterInfo / sim.itemFitsWater）。
export const WATERS = {
  fresh: { name: 'かわ', items: ['fresh', 'both'] },
  salt:  { name: 'うみ', items: ['salt', 'both'] },
  pond:  { name: 'いけ', items: ['fresh', 'both'] },
  dream: { name: 'ゆめ', items: ['fresh', 'both'] },   // v0.8 ゆめ係：ゆめのすいそう（器具・飾りは 入れない。sim.itemFitsWater が はじく）
  // v0.11 いきもの係：しんかいの すいそう。うみの 水なので うみ・どちらでも の 器具と かざりが つかえる。
  // くらい 岩・ねっすいの ふきだし口・マリンスノーは かざりでは なく すいそうに いつも ある（js/aquarium/tank.js）
  deep:  { name: 'しんかい', items: ['salt', 'both'] },
};

// ---------------- v0.11 おやすみすいそうの 上限（おやすみ・ずかん係。しくみは sim.js の boxAdmit） ----------------
// エリア（その 子の water。ゆめは 'dream'）ごとに 20ぴき まで。こえる ときは あたらしい 子も ふくめた 21ぴきから
// 1ぴき えらんで ペットショップの おみせやさんに おねがい する（おれいの コイン）。ずかんの きろくは のこる。
// コインは Codex・agy と そうだん：どの レア度も おみせの いちばん やすい ねだん より ひくく（★1 40・★2 50・★3 250・★4 500・★5 1200）、
// つりの えさ 1こ 100 の きたいち（約50）を こえない。キラキラ ×3・おうかん ×1.5（ビッグの ＋10% は わかりにくいので なし）。
// おみせで うっている しゅるいは ねだんの はんぶん まで（shopCap。かって ゆずる で もうからない。Codex・agy の ゆびてき）。
// ゆめの 子は 絵に もどす（0コイン。むりょうで かけるので）。とくべつ（課金）の 子は かずに 入れない・えらべない。
export const BOX = {
  perWater: 20,
  sell: { 1: 10, 2: 20, 3: 60, 4: 120, 5: 250 },
  shinyMul: 3,
  crownMul: 1.5,
  shopCap: 0.5,
};

// ---------------- v0.8 ゆめのすいそう（ゆめ係。しくみは js/dream.js） ----------------
export const DREAM = {
  giftDay: 5,                  // ゲームの 5にちめ あさ 6じ いこうに 1かいだけ もらえる（sim.gameDay(min) >= 5）
  maxPerTank: 6,               // 1つの すいそうに 6ぴき まで（いまの すいそうと おなじ）
  maxCreatures: 30,            // ゆめの いきもの ぜんぶ（すいそう＋そうこ＋おやすみすいそう）。絵を セーブに 入れるので localStorage の 大きさの ため
  sizeCm: { s: 3, m: 6, l: 10 },   // えらんだ おおきさ（そだたない）
  start: { onaka: 80, health: 100, mood: 80, natsuki: 0 },   // かいた ばかりの いきもの
  steady: { temp: 25, clean: 100, air: 100 },               // ゆめのすいそうは いつも ちょうど よい
  nameMax: 8,                  // なまえ（ひらがな・カタカナ）
  artMaxChars: 400000,         // 絵 1まい（data URL）の ながさの 上限（512px の PNG で おおくて 200KB くらい）
  artBudgetChars: 3000000,     // 絵 ぜんぶ（art ＋ もじペンの overlay）の ながさの 上限（localStorage は 5MB くらい。ほかの セーブの ぶんを のこす）
  // みつもり：art 1まい 30〜100KB ＋ overlay（ほとんど すける）10〜30KB → 1ぴき 40〜130KB × 30ぴき ＝ 1.2〜3.9MB。
  // おおきい 絵ばかりの ときは maxCreatures より さきに artBudgetChars で とまる（ついか できない だけ。けさない）
};

// ---------------- ぼうけん ----------------
// 数は Codex と agy に 相談して まんなかを とった（つりの 重み Codex 50/28/15/6/1・agy 42/28/17/9/4 など）。
export const ADVENTURE = {
  openHearts: UNLOCK.adventure.heartsTotal,   // 300。これまでに あつめた ハート（heartsTotal。つかっても へらない）が この かずで ひらく
  // ひらいた とき もらえる もの：いけの すいそう（sim.addTank(state,'pond')。へやが いっぱいなら そうこ）と ガサガサの あみ
  gifts: { pondTank: true, items: ['gasa_net'] },
  pondTankIncludes: ['air_pump'],   // プレゼントの いけの すいそうに はじめから 入っている もの（ヒーターなし＝へやの おんど）
  // 行き先（ui の カードの じゅん）。あとで しんかい などを 足すときは ここに 1つ 足して、js/adventure.js の MODES に しくみを 書く
  places: [
    { id: 'sea', name: 'うみ', mode: 'fishing', bg: 'assets/adventure/bg_sea.jpg', line: 'つりざおで つりを しよう' },
    { id: 'pond', name: 'いけ', mode: 'gasagasa', bg: 'assets/adventure/bg_pond.jpg', line: 'あみで ガサガサ しよう' },
    // v0.11 しんかい たんけん係：すいそう 6つで ひらく（ハート 300 の ぼうけんが まだでも、ここだけ あそべる）
    { id: 'deep', name: 'しんかい', mode: 'deep', bg: null, line: 'せんすいかんで もぐろう' },   // 背景は CSS（css/dive.css。Codex の 作画は いきもの係に ゆずる）
  ],
  fishing: {
    obtain: 'fishing',         // fish.js の obtain が これの 生きものが つれる（water: 'salt'）
    rod: 'fishing_rod',        // はじめて うみに 入ったとき プレゼント
    bait: 'bait',              // state.inv.bait（こ）。1かい つるのに 1こ
    firstBait: 3,              // はじめての えさは 3こ プレゼント
    baitPrice: 100,            // つぎからは 1こ 100コイン（ユーザーの ことば。Codex 50・agy 80 は やすく したい 意見）
    buyPacks: [1, 5],          // まとめがい（わりびき なし）
    baitMax: 30,               // もてる かず（Codex・agy とも 30）
    // レア度ごとの 出やすさ（%）。まず レア度を きめて、その中の しゅるいは おなじ 出やすさ。
    // その レア度の しゅるいが まだ ない ときは のこりで わける。★4〜5 で 10%
    weights: { 1: 46, 2: 28, 3: 16, 4: 7, 5: 3 },
    pity: { every: 10, minRarity: 4 },   // ★4いじょうが 9かい つづけて 出なければ 10かいめは ★4いじょう（Codex 10・agy 12）
    // v0.10 キラキラ えさ（つり係・本人の 要望「500 の こうきゅう版。レアが つれやすい」）。state.inv.bait_gold（こ）
    // ★1・★2 が でない（★3いじょう かくてい）。てんじょう こみの ふつう（★4 10.7%・★5 4.6%）と くらべて
    // ★4 約3ばい（約32%）・★5（タコ）約2.8ばい（約13%）・イカ 約11%。★4いじょう 約45%。
    // 500コインで ★4いじょうの かずは ふつう 5かい（0.77ひき）より すくない（0.45ひき）＝「かずより 1かいの ドキドキ」の えさ。
    // Codex・agy とも E案（0/0/55/32/13）。タコは 13%（Codex 15%まで・agy 10〜13%）に とめて 特別感を のこす
    premium: {
      bait: 'bait_gold',
      price: 500,
      buyPacks: [1],             // まとめがい なし（おしまちがいで 1500 きえない。Codex・agy）
      max: 10,                   // ふつうとは べつに 10こ まで（Codex・agy）
      firstGift: 1,              // はじめて えさやさんに きた とき 1こ おためし（Codex・agy）
      weights: { 1: 0, 2: 0, 3: 55, 4: 32, 5: 13 },
      pityStep: 1,               // てんじょうは ふつうと おなじ カウンタで 1かい＝1（Codex。agy は べつカウンタ案。下の 報告を みて）
    },
  },
  gasagasa: {
    obtain: 'gasagasa',        // fish.js の obtain が これ（water: 'pond'）
    net: 'gasa_net',
    perDay: 1,                 // 1日 1かい（あさ 6:00 で もどる）
    weights: { 1: 36, 2: 28, 3: 21, 4: 10, 5: 5 },   // 1日1かい なので つりより すこし レアが 出やすい（★4〜5 で 15%）
    pity: { every: 7, minRarity: 4 },    // 6かい つづけて ★4いじょうが なければ 7かいめ（1しゅうかん）は ★4いじょう
  },
  // つりの 演出（ミリびょう）。タイミングで しっぱい しない。「ひく」は おしても おさなくても つれる
  fishingAnim: { cast: 700, wait: [1300, 2000], bite: 1600, reel: 800, rareExtra: 900 },
  gasaAnim: { sweep: 2100, lift: 700, rareExtra: 900 },
  // v0.11 しんかい たんけん係（しくみは js/deep.js と js/adventure.js、アニメは js/ui/dive.js）。数は Codex と agy に 相談して まんなかを とった
  deep: {
    obtain: 'deep',            // fish.js の obtain が これの 生きもの（water: 'deep'。15しゅ・いきもの係）
    openTanks: 6,              // もっている すいそう（へや＋そうこ・ゆめのすいそうも）が 6つで しんかい と さかな レースが ひらく（v0.9 おせわきと おなじ かぞえ方）
    tankIncludes: ['air_pump'],   // ひらいた とき プレゼントの しんかいの すいそう（ヒーター なし。2つめ いこうは おみせ tank_deep 1500）
    price: 3000,               // せんすいかん 1かい（本人）
    freeFirst: 1,              // さいしょの 1かいだけ むりょう（state.unlocks.deepFree ＝ つかった 日）
    // レア度ごとの 出やすさ（%）。3000コインは つりの 30かいぶん なので ★1は 出さない（Codex 0/37/35/23/5・agy 0/35/35/22/8）。
    // ★5 は「なかなか 出ない」（本人）ので 6%。しんかいの 15しゅは ★2〜★5（いきもの係）
    weights: { 1: 0, 2: 36, 3: 35, 4: 23, 5: 6 },
    pity: { every: 5, minRarity: 4 },   // ★4いじょうが 4かい つづけて 出なければ 5かいめは ★4いじょう（Codex 5・agy 4。むりょうの 1かいも かぞえる）
    // さいしょの むりょう 1かいは ★3いじょう かくてい（Codex 72/23/5・agy 55/37/8）。★5 は ふつうと おなじ 6%
    firstWeights: { 1: 0, 2: 0, 3: 64, 4: 30, 5: 6 },
  },
  // せんすいかんの アニメ（ミリびょう）。のりこむ → もぐる → サーチライト（ナレーション）→ まっしろ。タップで とばせる
  // （Codex 1.0/1.8/3.2/0.6・agy 1.2/2.0/2.8/0.7。読む じかんを サーチライトに よせる）。noSkip：はじめての 1かいは さいしょの すこしだけ とばせない
  diveAnim: { board: 1100, dive: 1900, search: 3400, white: 900, noSkipFirst: 1500 },   // さがす・まっしろ を すこし ながく（ナレーションを よみきる・ぽわーっと。Codex・agy の 2かいめ）
};

// ---------------- v0.9 じどう おせわき（おせわき係。しくみは js/autocare.js） ----------------
// よごれの きじゅんは Codex（62→68・ごみ 3→1）と agy（60→75 か 68・ごみ 3→0/1）に 相談。
// 「ピカピカ（70）」の ごきげんボーナスは じぶんで みずかえ した とき だけに のこす ため 68 で とめる。
export const AUTOCARE = {
  giftAt: 6,                   // もっている すいそう（へや＋そうこ・ゆめのすいそうも かぞえる）が 6つで 1かいだけ もらえる
  count: 3,                    // もらう かず（おみせでは うらない。つけかえ できる）
  feedBelow: 30,               // おなかが 30 を きった いきものに
  feedTo: 75,                  // 75 まで ごはん（あとは じぶんで あげて なつきを あげる よりょく）
  cleanBelow: 62,              // きれいさ が 62 未満で じどう みずかえ（cleanMin が いちばん たかい 子＝60 より すこし うえ）
  cleanTo: 68,                 // 68 まで もどす（ピカピカ 70 の てまえ）
  wasteAt: 3,                  // そこの ごみ が 3こ いじょう（ヒントが 出る まえ）で じどう そうじ
  wasteTo: 1,                  // 1こ まで へらす（さいごの ひとすくいは あみで。おそうじロボと おなじ）
  leftoverAt: 1,               // たべのこし が 1こ いじょうで 0 に（みずかえ・そうじ の ときも 0）
  noticeGapSec: 45,            // 見ている すいそうの「おせわきが …したよ」は げんじつ 45びょうに 1かい まで（Codex 60・agy 30）
};
