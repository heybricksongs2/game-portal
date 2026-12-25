/**
 * 掲載ゲーム一覧（データ駆動）
 *
 * 新しいゲームを追加する場合は、この配列にオブジェクトを1件追加するだけで
 * 横長バナー・詳細パネル・「遊ぶ」ボタンが自動生成される。
 */
export const GAMES = Object.freeze([
  Object.freeze({
    id: 'saikin-bokumetsu',
    title: '細菌撲滅',
    description: 'ドラッグ移動・タップ回転・高速スライドすり抜け対応のスマホ向け落ち物パズル。',
    url: 'https://heybricksongs2.github.io/fucking_ultimate_repository/',
    thumb: './assets/saikin-bokumetsu.svg',
    tags: Object.freeze(['パズル', 'スマホ対応']),
    updatedAt: '2026-12-24',
  }),
]);
