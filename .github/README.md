# 这卡我炸定了 · 放学篇

> “没带卡？这张借你。先把我的马翻过来！”

**[下载安卓试玩包](https://github.com/mmppoo/zhaka/raw/refs/heads/v4-proto/preview/after-school.apk)　[下载电脑离线版](https://github.com/mmppoo/zhaka/raw/refs/heads/v4-proto/preview/after-school.zip)　[看 44 秒连续试玩](https://github.com/mmppoo/zhaka/raw/refs/heads/v4-proto/preview/after-school.mp4)**

这是 `v4-proto` 分支的竖屏单人试玩。安卓包约 6.3 MiB，能和 [3.0 国运之争](https://github.com/mmppoo/zhaka/releases/tag/v3.0.0) 同时安装。电脑上把 ZIP 解压，双击 `after-school.html`。游戏不需要联网，进度保存在当前设备和浏览器里。

<img src="../preview/yard-first.jpg" alt="周一，阿满在三号楼下借你一张卡" width="24%"> <img src="../preview/yard-peek.jpg" alt="沿封口撕开纸包，慢慢搓出一张白龙马" width="24%"> <img src="../preview/yard-table2-2.jpg" alt="周三，和雨桐在水龙头边打亮膜卡" width="24%"> <img src="../preview/yard-map3.jpg" alt="从三号楼走到南门的路线" width="24%">

## 先蹲下来，试三摊

1. **第一摊**　看白龙马下面翘起的那条边。按在光点上，向卡里划一小段，松手。拍到正中，反倒会把边压平。
2. **第二摊**　换「飞卡」。从左边那张的外侧起手，横着穿过两张卡。阿满答应了，一拍翻俩就借你汽水瓶盖。
3. **第三摊**　拿黑熊精扣角，再换沙僧拱掌。看看上一拍撬开的缝，下一拍还能不能用。翻完这三摊才拆第一包。

从周二开始，翻到的归自己，还能接着拍一次。两拍之后必须换人。别人刚刚撬开的边，你也能捡漏。每天打完三摊一起数，四个对战日赢下三天，南门就有人递给你一张字条。

## 这一周能玩到什么

- **五次放学，十五摊。** 树下有人拿双层挂历纸压你，车棚能借铁圈弹回来，水池边一层膜就能让拱掌吃瘪。三次岔路一共八种走法，地图会记住你走过的路。
- **手里留三张。** 六个流派可以两两配合。先打中，再换一张，像「掀风 × 重压」会撑开风口。走到不同地方还能借到七种小物件中的几样。书包里可以折角、配重、涂粉。
- **一包三张，自己慢慢拆。** 横撕封口，向上搓卡，松手就停。每周有一张大家不愿意拿的旧卡。把它带上场，试出异样，再回书包擦掉旧墨。角上的 N 还在，招式已经变了。
- **周六自由摆卡。** 用周五刚抽到的卡，自己摆一到六张，转方向、换卷边、压叠、洒水。可以照原样重摆，比较同一摊用不同手法会怎样。
- **再约一周。** 旧卡册和最好成绩保留，手牌、手工和朋友借的东西重新来。四张错印卡轮着出现。小区只出 N、R、NR、SR，SSR 只留给后续国运战。

本篇可玩到梧桐小区南门和周六的井盖。街区、城市、全国选拔及国运战仍在规划中。物理采用俯视桌面加高度和转动的模拟，落地朝向决定翻面。

## 试玩与制作记录

[完整玩法设计](../docs/放学篇玩法设计.md)　[实测数据和限制](../docs/放学篇验收.md)　[单文件 HTML](https://github.com/mmppoo/zhaka/raw/refs/heads/v4-proto/preview/after-school.html)

开发入口是 [v4-proto/after-school.html](../v4-proto/after-school.html)。同目录的 `index.html` 是此前的手感实验。用 Node.js 在仓库根目录执行下列命令，即可重新生成离线单页、检查翻面与开包规则、比较打法。触摸测试会拉起隔离的无界面 Chrome，默认使用 macOS 上的 Google Chrome，也可以用 `CHROME` 指定程序路径。

```sh
node v4-proto/bundle.mjs
node tests/yard-core.cjs 10000
node tests/yard-balance.cjs 1000
node tests/yard-touch.mjs preview/after-school.html check 390 844
```
