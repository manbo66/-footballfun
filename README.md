# 球迷

**球迷**是一款安卓足球数据应用，支持查看欧洲五大联赛和欧冠的积分榜、赛程、射手榜、助攻榜和球员评分。联网时可刷新数据，离线时可查看已保存的内容，并支持深色模式。

## 安装

在本仓库的 [Releases](../../releases) 中下载 APK，在 Android 9 或更高版本的手机上安装。当前提供小范围试用的调试版。深色模式开关在页面底部。

## 本地构建

在仓库根目录使用 Node.js 24 运行以下命令，生成网页并同步到安卓工程。

~~~bash
node scripts/check.mjs
node scripts/android-assets.mjs
~~~

用 Android Studio 打开 FootballHub 目录，安装 Android SDK 37，完成 Gradle 同步后运行应用。也可直接打开生成的 dist/index.html 查看独立网页。

赛事数据、球员照片和队徽来自第三方。数据可用性和更新时间取决于来源，离线内容以页面标注的时间为准。
