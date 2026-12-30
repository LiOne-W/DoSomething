# 水墨战斗逐帧原画

![八向动作图集演示](八向斗法.gif)

动图用于检查朝向和轮廓，动作按统一节拍展示。实战由命中、施法、受击和死亡事件驱动，化墨、击退和法术在游戏中叠加。

- 三位修士各 40 格。每行依次为四帧悬飞、起手、施法、受击、败退。每格 160 × 160。
- 妖狼、妖蛛、僵尸、狐面怨灵和牛魔各 30 格。每个方向两帧追击，另有蓄势、扑击、受击和倒地。打包时按每行 15 格连续排列，每格 128 × 128。
- 五组原画朝向依次为南、东南、东、东北、北。西南、西、西北复用东侧镜像。图集索引和运行时资源地址见 [art.ts](../../mojuan-xiuxian/src/game/art.ts)。
- 在当前目录使用 Node.js 24 和 sharp 0.35.6，先运行 `node pack.cjs` 从原画生成 WebP 和 QA 预览，再运行 `node preview.cjs` 输出动图。图集变更后需转存并更新游戏资源地址。
- 在仓库根目录运行 `node --test tests/verify-stick.mjs tests/check-trail.mjs tests/check-items.mjs tests/check-inkedge.mjs` 验证动作、输入和战斗。运行 `node tests/item-stats.mjs` 检查画布调用。
