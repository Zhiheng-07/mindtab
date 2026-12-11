# 发布门禁：统一分组与可恢复升级

当前状态：留档。桥接包已作为 v0.2.9 发布，功能包随 v0.3.0 发布；下文为发布前的验收记录。基线使用本地封存的 v0.2.8 ZIP，并非已核实的 Chrome 商店签名版本。自动化中的 manifest 版本号只用于隔离测试，不占用真实发布版本。

## 包和发布顺序

- **兼容桥接包**（独立分支 `dot/mindtab-v4-bridge`）：保留原首页和文件夹交互。若现有数据库是 v3，继续使用 v3；已被功能包升级到 v4 的配置，则读取 v4 并保留新分组、成员关系和组内置顶。清空数据必须删除实际存在的所有收藏表。桥接包未公开发布时，商店的一键回滚不会自动选中它。
- **功能包**（`dot/mindtab-unified-groups`）：引入 v4 新分组表，只加表，不重写旧书签。搜索位置不变。分组支持拖拽、右键，以及书签卡片/置顶快捷项上的分组按钮；鼠标悬停、键盘聚焦、粗指针设备均可发现入口。日期卡默认关闭；本期不包含 Token 统计和新增权限。
- 真正发布前，在原商店条目 `ildffcgdmbcaenjkbapfcgaklaejohme` 的 Status 和 Package 核实现行版本、已提交版本、渠道、发布百分比、政策状态与签名要求。取得可验证的现行基线后，重跑下方演练，并统一正式版本号和发布说明。
- 若要把商店一键回滚作为恢复方案：先让桥接包在原条目成为 **100% 发布版本** 并确认目标，之后再提交功能包，选择人工发布，不选审核通过即上线。若可用分批发布，它不替代桥接包；分批期间一键回滚针对前一个 100% 版本。不要把已升级的用户配置回滚到只能读取 v3 的旧包，也不要要求用户删除扩展、清空数据或把 HTML 当作分组完整备份。

参考：[发布更新](https://developer.chrome.com/docs/webstore/update) · [回滚规则](https://developer.chrome.com/docs/webstore/rollback)。

## 自动验收

在隔离 Chrome 配置中运行，不使用日常浏览器数据。先在桥接与功能两处分别执行 `npm run lint && npm run build && npm test`，再在功能分支运行：

```sh
node scripts/unified-groups-smoke.mjs /path/to/legacy-dist
node scripts/compatible-recovery-smoke.mjs /path/to/legacy-dist /path/to/bridge-dist dist
npm run smoke
```

恢复演练：同一测试扩展 ID 下，桥接首次更新仍为 v3，并能返回原程序；用户跳过桥接直接更新也能成功迁移；已有分组的数据使用桥接时，普通保存、HTML 导入和置顶信息仍正常，回到功能版后已有组和空组仍在；取消清空不会改变数据，确认清空后重新加载任何 v4 兼容包都不会恢复已删除的分组和书签。上述演练不代替真实签名包和后续商店发布验证。
