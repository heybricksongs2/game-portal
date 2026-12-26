/**
 * 掲載ゲーム一覧（データ駆動）
 *
 * 新しいゲームを追加する場合は、この配列にオブジェクトを1件追加するだけで
 * 横長バナー・展開アニメーション・詳細パネル・「遊ぶ」ボタンが自動生成される。
 * thumb: 閉じているときの静止サムネイル
 * thumbAnimated: 開いているときだけ再生するアニメーションサムネイル（任意）
 * ambient: 展開時に背景へ淡く広がるグラデーション色 [メイン, サブ]（RGB 文字列・任意）
 */
export const GAMES = Object.freeze([
  Object.freeze({
    id: 'saikin-bokumetsu',
    title: '細菌撲滅',
    description: 'スマホでの操作に最適化した落ち物滅菌パズル',
    url: 'https://heybricksongs2.github.io/fucking_ultimate_repository/',
    thumb: './assets/saikin-bokumetsu.svg',
    thumbAnimated: './assets/saikin-bokumetsu-anim.svg',
    ambient: Object.freeze(['86, 76, 238', '60, 114, 245']),
    author: 'type-N',
    tags: Object.freeze(['パズル', 'スマホ対応']),
    updatedAt: '2026-12-24',
  }),
  Object.freeze({
    id: 'crash-athletic',
    title: 'Crash Athletic',
    description: 'ジャイロ＆タッチ＆フーで挑むスマホ向け鉄骨バランスアクション',
    url: 'https://heybricksongs2.github.io/crash-athletic/',
    thumb: './assets/crash-athletic.svg',
    thumbAnimated: './assets/crash-athletic-anim.svg',
    ambient: Object.freeze(['217, 72, 59', '244, 197, 66']),
    author: 'type-N',
    tags: Object.freeze(['アクション', 'ジャイロ', 'スマホ対応']),
    updatedAt: '2026-12-26',
  }),
]);
