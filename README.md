# Game Portal

自作ブラウザゲームをまとめたスマホ対応ランチャー型ポータルサイト。

- 公開 URL: https://heybricksongs2.github.io/game-portal/

## 収録ゲーム
- **細菌撲滅**: https://heybricksongs2.github.io/fucking_ultimate_repository/

## 新しいゲームを追加する方法
`src/games.js` の `GAMES` 配列に1件追加し、`main` へプッシュするだけで自動反映される。

```js
Object.freeze({
  id: 'my-game',
  title: 'ゲーム名',
  description: '一言説明',
  url: 'https://heybricksongs2.github.io/<repo>/',
  thumb: './assets/my-game.svg',
  tags: Object.freeze(['ジャンル', 'スマホ対応']),
  updatedAt: '2026-12-25',
}),
```
