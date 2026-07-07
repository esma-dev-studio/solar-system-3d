# Solar System 3D

太陽系の惑星・準惑星・主要衛星を、暗い宇宙空間に美しく立体表示するWebアプリ。
天体の位置は**実際の軌道要素(NASA JPL・J2000近似)からケプラー方程式を解いて日付連動**で計算している。

- **公開ページ**: https://esma-dev-studio.github.io/solar-system-3d/
- リポジトリ: https://github.com/esma-dev-studio/solar-system-3d

## 起動方法

```bash
npm install
npm run dev
```

表示されたURL(既定: http://localhost:5184)をブラウザで開く。
本番ビルド: `npm run build` → `dist/`。

## 収録天体(18)

- 恒星: 太陽
- 惑星: 水星・金星・地球・火星・木星・土星(環つき)・天王星(環つき)・海王星
- 準惑星: 冥王星
- 主な衛星: 月・イオ・エウロパ・ガニメデ・カリスト・タイタン

## 機能

| 機能 | 内容 |
| --- | --- |
| 時間再生 | 停止/1日・1週・1月・1年毎秒。日付連動で公転・自転(逆行含む) |
| 天体クリック | 諸元ポップアップ(直径・距離・周期・衛星数・豆知識) |
| 追跡 | ポップアップの「この天体を追跡する」でカメラが天体に追従 |
| 表示調整 | 天体ごとのON/OFF・名前表示・惑星サイズ倍率・軌道線/AUグリッド濃さ |
| 視点 | ドラッグ回転 / 右ドラッグ移動 / ホイールズーム / チルト⇔黄道北極 / リセット |

## スケールについて(重要)

実寸では惑星は見えない(海王星軌道は太陽直径の6000倍以上)ため、**視認性優先の圧縮表示**を採用:

- 距離: べき乗圧縮 `表示半径 = 6.0 × (AU)^0.55`(順序・楕円の形の印象は維持)
- 惑星サイズ: べき乗強調 + ユーザー倍率(×0.3〜×3)
- 衛星の軌道半径: 母天体サイズ基準の見やすい距離

軌道の向き・離心率・軌道傾斜(冥王星の17°など)・惑星の位置関係(日付基準)は実データに基づく。

## データ・素材

- 軌道要素: NASA JPL "Approximate Positions of the Planets"(J2000近似)
- 物理諸元: NASA ファクトシートの概数
- テクスチャ: [Solar System Scope](https://www.solarsystemscope.com/textures/) (CC BY 4.0)

## GitHub Pages へのデプロイ

```powershell
Remove-Item -Recurse -Force dist; npm run build
New-Item -ItemType File dist\.nojekyll
cd dist
git init -b gh-pages
git add -A; git commit -m "Deploy to GitHub Pages"
git push -f https://github.com/esma-dev-studio/solar-system-3d.git gh-pages
cd ..; Remove-Item -Recurse -Force dist\.git
```

## 技術スタック

Vite / React 18 / TypeScript / Three.js(OrbitControls, Line2, CSS2DRenderer, UnrealBloom)

## ディレクトリ構成

```
public/textures/  惑星テクスチャ(Solar System Scope, CC BY 4.0)
src/
├─ components/    UI(操作パネル・ポップアップ・タイムバー・リセット)
├─ data/          天体データ(軌道要素・諸元・豆知識)
├─ hooks/         React と Three.js の接続
├─ scenes/        Three.js(シーン統括・天体生成・星空背景)
├─ types/         型定義
└─ utils/         ケプラー軌道計算・表示スケール変換
```
