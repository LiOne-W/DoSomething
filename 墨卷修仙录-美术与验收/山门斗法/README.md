# 山门斗法

summit.png 和 summit.webp 为沉浸式入口原画和投放图。summitFull、valleyShort 等为平台浏览器截图。八向斗法.gif 为动作编排预览，游戏内的攻击时机和镜头由引擎控制。

- brush-sword、poison、corpse 分别对应剑、毒、尸三道。每方向先排四帧悬飞，再拼接同名 -action 的蓄势、出招、受击、倒地。
- brush-wolf、spider、jiangshi、wraith、demon 依次排列，每类五向，每向六帧，依次是移动两帧、蓄势、扑击、受击和倒地。按每行 15 格打包。
- 正面、斜前、侧面、斜后、背面配合镜像组成八向。summit-base 用正面动作和原飞剑作加载过渡。

在本目录使用装有 sharp 的 Node.js 依次运行 node pack.cjs、node validate.cjs 和 node preview.cjs。基础图集依赖上级游戏素材目录中的 atlas.webp。更换产物后需重新上传并更新 src/game/art.ts 的资源地址。
