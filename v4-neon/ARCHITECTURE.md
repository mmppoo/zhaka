# 《这卡我炸定了》v4.2.0 架构契约与 20 法则落地规范

> 独立分支：`neon-v4.1` · 独立目录：`v4-neon/` · 目标版本号：`v4.2.0`  
> **红线**：所有蜂群成员仅允许修改 `v4-neon/` 下的文件，**严禁修改或删除** `v4-proto/`、`web/`、`preview/`、`release/`、`README.md`！

---

## 一、视觉铁律（全员死守）
1. **100% 继承原版 3.0 精品手工美学**：深藏青夜幕 `#0b131e` × 琥珀暖金 `#ffce62` × 锋芒青蓝 `#7eeada` × 朱红 `#fa5430`；凌厉斜切 `clip-path`、立体厚投影按钮、双层金线藏青弹层 `.panel`。
2. **零 Emoji 当 UI 图标**：全部用 SVG `<symbol>`、CSS 几何图形或原版美术贴纸（`../web/assets/*.webp`）。
3. **全屏实景贯穿**：井盖 `board.webp`、小卖部 `kiosk.webp`、小区/街区手绘地图 Canvas 必须 100% 铺满 `390px × var(--H)` 舞台，拒绝圆角黑盒堆叠的 AI 仪表盘感。
4. **每一个 UI 元素必须职责清晰、数值真实、反馈闭环**，绝不留无用摆设按钮或假进度条。

---

## 二、游戏整体结构节奏（融合 @gognaa 20 条黄金法则）

```
[封面/继续]
   ↓
[真实缩放世界地图（#18 张弛休息期 + #19 工具解锁世界）]
   ├── 第一幕：梧桐小区（6 地点：旧井盖 / 树荫下 / 沈婆婆小卖部 / 滑梯沙坑 / 车棚空地 / 篮球场）
   ├── 打出小区名声 / 学会 4 大手法 / 觉醒首张伪标后 → 镜头平滑 Zoom-Out！
   ├── 第二幕：青藤街区（小区缩成左下角，解锁：实验小学 / 文具一条街 / 天桥夜市 / 少年宫）
   └── 远方锁雾地标（江城全图 / 全国大赛 / 国运擂台，提示后续解锁条件）
   ↓ 点击地图人物/据点进入约战面板
[约战前确认（#1 风险与回报）]
   ├── 常规切磋（安全路线，常规卡阵，赏金 1×）
   └── 加码豪赌（高危路线：加铁卡/少 1 拍，赏金 2.5× + 额外闪卡包进度，风险事前完全可见！）
   ↓
[旧井盖 2.5D 真物理 × 肉鸽实拍]
   ├── #3 连招倍率表（连续翻卡/反应叠 ×1→×4 + 升调音效，断招归零）
   ├── #4 完美时机窗口（拖动蓄力条内 74%~88% 巧劲金绿窗，精准松手触发 1.5× 暴击 + 闪光 + 专属炸响）
   ├── #7 三角物理克制（厚卡/叠堆怕扣角、覆膜滑卡怕斜切、翘边卡群怕拱掌、散阵怕飞卡留场）
   ├── #8 气势一源两用（最多 3 格，仅靠命中/破防/打断积攒，二选一消耗 2 格：①「爆气炸拍」强攻显威 ②「稳手续拍」危急保命+1拍）
   ├── #9 对手招式三段预告（特定目标卡亮红框倒计时 2~3 拍 → 倒计时归零发动加固/泼水/压平；提前翻掉阵眼卡即「破招打断」+1气势+赏金！）
   ├── #10/#11 高光峰值与绝境翻盘（爆气/觉醒卡显神明虚影高光；仅剩 1 拍且剩卡 ≥2 时触发「背水一搏」扩大完美窗并补满气势）
   └── #6/#20 物理×元素涌现碰撞（油膜+火星=气爆、水洼+雷电=集体感电震翘、水洼+斜切=冰壶滑撞、翘边+拱掌=风口暴击+尾流连掀、飞卡留场+扫过=二段接力）
   ↓
   ├── 胜利 → [胜利彩池抉择（#2 Press Your Luck）]
   │        ├── 连炸彩池随连胜翻倍（×1 → ×1.8 → ×2.8 → ×4.0）
   │        ├── 随时可点「见好就收」落袋全部零花钱与卡包回小区休整（#18）
   │        ├── 或点「乘胜连战」带着彩池押注下一位发小（赢则彩池暴涨，输则未落袋彩池清零！）
   │        └── 每胜一局必触发 [#5 三选一肉鸽改装/街区法宝]（改物理规则而非白字数值！）
   │
   └── 败北 → [#13 功亏一篑进度条 + #14 1 秒极速重开]
            ├── 一条干净进度条标出本次完成度（如 88% · 距翻盘差 1 张）与历史最佳线
            └── 正下方「1 秒重拍」零跳转内存重置，立刻再战！
```

---

## 三、全局模块接口契约（严格遵守，确保无缝对接）

所有模块挂载在 `globalThis` 下，加载顺序：
1. `sfx.js` (`window.V4SFX`)
2. `cards-v4.js` (`window.V4Cards`)
3. `physics-v4.js` (`window.V4Physics`)
4. `pack-v4.js` (`window.V4Packs`)
5. `world-v4.js` (`window.V4World`)
6. `map-render.js` (`window.V4MapRenderer`)
7. `app-v4.js` (总控)

### 1. `window.V4SFX` (`v4-neon/sfx.js`)
新增接口（保留原有全部方法）：
- `perfectHit()`：完美巧劲窗口命中清脆金鸣
- `comboUp(level)`：连招升级（1~5 阶逐级升调！）
- `telegraphWarn()`：对手阵眼招式蓄势警示低音
- `interrupt()`：成功打断对手招式清脆破阵音
- `bankPot()`：彩池落袋硬币叮当声
- `mapZoom()`：地图 Zoom-Out 镜头拉远氛围音

### 2. `window.V4Cards` (`v4-neon/cards-v4.js`)
保留原有 `GRADES` (10级), `GRADE_MAP`, `MATERIALS`, `SCHOOLS`, `CARDS`, `CARD_MAP`, `images`, `loadImages`, `displayInfo`, `renderCardTexture`, `paintPreview`，新增：
- 每张卡增加 `tags: string[]`（从 `['wind','oil','fire','water','volt','heavy','iron','echo','blade']` 中取 1~2 个，用于 #6 Synergy 与 #20 规则碰撞！）
- 新增 `SYNERGIES`：流派与标签乘法反应表（至少 6 组真实物理×元素联动定义，带中文名、触发条件、倍率与说明）
- 新增 `RELICS`（街区法宝，6~8 件）与 `MODS`（手工改卡词条，6~8 种，如：`折燕尾角`、`背面贴铁片`、`抹滑石粉`、`刷煤油膜`、`绕铜丝导电`、`双面回弹胶`，每件改卡真正改变物理参数或追加标签！）
- `CARDS` 扩充至 **28+ 张**（涵盖小区 N/R/NR/SR、街区 HR/PR/UR/SP/MR、以及 4 张伪标残卡）

### 3. `window.V4Physics` (`v4-neon/physics-v4.js`)
保留 `STYLES`, `LID_RADIUS`, `evaluateShot`, `bestGapEdge`, `terrainRidgeLift`, `TableSim`，扩展：
- `createBoardCard` 支持新字段：`oil: boolean`（油膜，遇火/高速摩擦触发闪燃气爆！）、`intent: { move, turns, name, desc } | null`（对手阵眼招式预告！）、`modId: string | null`
- `evaluateShot(world, aim, striker, opts)`：
  - `opts`: `{ boosted: boolean, combo: number, relics: string[], cardMod: string|null, comeback: boolean, prevSchool: string|null }`
  - 完美时机巧劲区计算：`sweetBand: [lo, hi]`（默认 `[0.74, 0.88]`，背水一搏或特定法宝扩宽至 `[0.62, 0.94]`），返回 `sweet: boolean`
  - 返回 `synergies: [{ name, mult, desc }]`（本次预计触发的所有标签协同/系统碰撞！）
- `TableSim` 扩展：
  - `loadBattle(config)`：接受 `{ cards, puddles, oilSpots, hasRidges, enemyMove, maxShots, isRisky }`
  - 渲染：**对手红框倒计时阵眼标（`!` + 剩余拍数）**、油膜暗虹色斑块、水洼感电弧光、完美巧劲爆发闪屏、连招倍率漂浮徽章、爆气大招金色冲击波
  - 回调 `onShotSettled(stats)` 的 `stats` 新增：`{ flippedCount, priedCount, collisions, chainFlips, totalDamage, relayTriggered, triggeredMyth, sweet, interruptedIntent, intentTriggered, synergiesTriggered: string[], progressPct }`
  - 新增 `advanceEnemyIntent()`：每拍结束后若阵眼未被翻面，倒计时减 1；归零时真实发动招式（`press` 压平全场翘角 / `armor` 加固最硬两张血量 / `wet` 泼水覆膜 / `wind` 偏移阵型），并在画面播报反馈！

### 4. `window.V4Packs` (`v4-neon/pack-v4.js`)
- `PACK_TYPES` 扩展为 3 档（含解禁区域标记 `unlockAct: 1 | 2`）：`五毛平装包`(5毛)、`一元闪卡包`(1元)、`文具街秘藏包`(2元，街区解锁)
- 引入 **#15 惊喜大奖与透明保底**：`rollPackCards(packId, pityState)`，返回 `{ items, isJackpot, nextPity }`，累计未出高阶/伪标达保底必出大奖，并在慢搓卡角时呈现额外 1.5s 悬念震动与金光！
- `PeelRitual`：保持零 `getImageData` 逻辑网格，支持从 `world` 读取伪标卡当前共鸣值/实战剥壳进度（同时也保留“体验模式/达标可擦”清晰提示，不卡死玩家体验）

### 5. `window.V4World` (`v4-neon/world-v4.js`) + `window.V4MapRenderer` (`v4-neon/map-render.js`)
- **持久化存档**（`localStorage` key: `zk.v42.neon.save`，带版本校验与一键重开档）
- **两幕真实可交互地图节点 + 远景锁雾**：
  - **第一幕「梧桐小区」（Zoom Scale = 1.0）**：6 个手绘坐标点（旧井盖-阿满、三号楼树荫-石头、沈婆婆小卖部-拆包/散卡筐、滑梯沙坑-小漆、小卖部雨地-雨桐、傍晚篮球场-夏燃[小区王Boss]）
  - **第二幕「青藤街区」（打赢夏燃后触发镜头平滑 Zoom-Out 到 0.56，小区缩为左下温暖一块，迷雾散开！）**：解锁 4 个街区新据点（实验小学后门-飞仔、文具一条街-白砚鉴卡摊、天桥夜市-高远、少年宫擂台-陆峥[街区王Boss]），并露出远方锁定雾标「江城大桥 · 全国赛区 · 国运天外擂（敬请期待）」
- **工具解锁世界（#19）**：初期只开放「拱掌」，打赢石头领悟「扣角」、打赢雨桐领悟「斜切」、打赢小漆/解锁改装后领悟「飞卡」，且地图上原本锁着的据点会提示所需名声或手法！
- **完整约战配置生成器**：`buildBattleConfig(nodeId, risky)`（自动生成安全路线 vs 加码豪赌路线的卡阵、血量、对手预告招式、赏金与包进度，以及每关的隐藏物理巧解提示）
- **连炸彩池（#2 Press Your Luck）**：`pot: { mao, packPts, streak, mult }`，提供 `addWinToPot()`、`bankPot()`、`bustPot()`
- **三选一肉鸽构筑（#5）**：`rollDraftChoices(state)` 永远保证 3 个**不同类型**（1 张新卡/强化 + 1 个手工改卡 + 1 件街区法宝），绝不给三个同类选项
- **伪标实战共鸣成长**：带着伪标残卡打满指定次数或翻掉高阶卡时，共鸣条涨满，在地图/卡册高亮提示“可亲手擦漆破壳！”
- **`V4MapRenderer`**：在 `<canvas>` 上用精美的手绘暖夕阳俯视地图风绘制小区楼栋、林荫小道、粉笔跳房子、旧井盖、小卖部红白雨棚、街道马路、江边远景与平滑 Zoom-Out 镜头动画，点击地图建筑/发小头像直接交互！
