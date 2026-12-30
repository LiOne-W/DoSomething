# DoSomething

- `mojuan-xiuxian/` 包含《墨卷修仙录》兴趣卡源代码、设计说明和性能记录。
- `墨卷修仙录-美术与验收/` 收录原画、游戏素材与验收截图。

## 本地配置

首次克隆后，将 `mojuan-xiuxian/feed/feed-card.example.json` 复制为同目录的 `feed-card.json`，在 `ContentInfoList` 中填写当前作品的 `PageURL`。实际分享链接仅保存在本地。已有本地配置时请保留原文件。

需要连接预览数据库时，通过运行环境提供 `MYSQL_ADDRESS`、`MYSQL_USERNAME` 和 `MYSQL_PASSWORD`。请勿将凭据写入仓库。
