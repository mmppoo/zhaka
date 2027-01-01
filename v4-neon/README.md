# 这卡我炸定了 · 梧桐巷

**v5.1.0 竖屏试玩版**　[下载安卓包](https://github.com/mmppoo/zhaka/releases/download/v5.1.0/zhaka.apk)　[下载离线单页](https://github.com/mmppoo/zhaka/releases/download/v5.1.0/zhaka.html)　[版本页](https://github.com/mmppoo/zhaka/releases/tag/v5.1.0)

放学铃响，阿满在楼下摆好三张卡。五拍之内把它们都翻过来，就算你赢。手指按在翘边外侧，向外拖，力度进到绿色区域再松手。拖回原点可以取消。

每次赢下对局，从三件奖励里挑一件。点选只看效果，按底部的黄色按钮才领取。

- **卡牌**可以放进卡册或直接替换首发。同名卡会积攒升级碎片。
- **改装**要选一张卡安装。先看力道变化，之后可以去卡册换装。
- **法宝**从下一场开始自动生效，不占手牌位置。

领取物品后，可以收下奖金回地图，也可以带着未领奖金继续连胜。下一局输了会失去未领的奖金和积分，已经选好的物品保留。攒够 100 积分就送一包平装包。

本版开放梧桐老院子和青藤街区，共 9 位对手、28 种卡。国运战尚未开放，卡包不会开出 SSR。游戏内的零钱都来自对局，无真实支付。

## 存档和声音

安卓包适用于 Android 8.0 及以上，使用独立包名 cn.zhakawang.neon。离线单页请下载后用浏览器打开。同一个浏览器、同一个站点下可以继续读取 V5 网页存档。移动文件、换浏览器或换到安卓包时，存档不会自动跟随。首页右上角可以调整音量、静音、试听拍卡声或单独开关振动。

## 从源码构建

从仓库根目录运行。脚本使用 Node.js 22 或更高版本和本地 Chrome，可以用 CHROME 环境变量指定浏览器路径。

```sh
node v4-neon/tools/bundle.mjs
node v4-neon/tests/play.mjs work/release/zhaka.html 390 844 sample 1
node v4-neon/tests/pack.mjs work/release/zhaka.html
node v4-neon/tests/audio.mjs work/release/zhaka.html
```

安卓打包需要本机已配置的 Android SDK 36、Build Tools 36.0.0 和 JDK。将 SIGNING_DIR 指向仓库外的测试签名目录，内含 test.p12 和 keypass，别名 localtest。运行 `bash v4-neon/tools/android.sh`。输出在 work/release。脚本会比对 APK 内的网页和离线单页是否一致。

[本次插画与音效的制作记录](ART.md)
