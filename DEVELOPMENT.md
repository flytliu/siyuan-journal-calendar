# 轻记日历 · v1.3.0

使用方法见 [插件说明](public/README.md)。源码基于 [思源日历面板 v0.5.4](https://github.com/gradypark86/siyuan-plugin-calendar/tree/v0.5.4)。运行时仅依赖思源前端公开插件接口和本地内核，打包内含 Vue、Day.js。构建需要 Node.js 22、pnpm 和 Python 3。

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm run check
pnpm test
pnpm run build
python3 scripts/package.py
```

农历与节气数据已预生成并随源码提供。需要更新时使用 `pnpm run lunar`，再执行检查、测试和打包。生成器 scripts/lunar.mjs 使用 [lunar-typescript](https://github.com/6tail/lunar-typescript) 1.8.8，生成 src/lunar-data.json。src/almanac.ts 实现农历、节日、节气和重复日期计算。年度放假表仅按正式通知更新，来源见插件说明。src/lib/DisplaySettings.vue 负责显示设置与倒计时预览。tests/almanac.test.mjs 覆盖日期连续性、休班天数、跨年及闰月规则。

构建成品位于 output 目录，将安装包复制为 package.zip 后上传至 GitHub Release。发布包根目录含 plugin.json 和 index.js。

- src/journal.ts 负责模板、索引、图标规划、复核与写入。日记由思源原生创建接口一次生成，避免重复插入模板。
- src/journal.md 是内置模板，src/lib/JournalSettings.vue 是设置和预览界面。
- src/components/Calendar.vue 负责日历交互和状态更新。src/utils/notebook.ts 负责周记、月记和年记。
- src/records.ts 和 src/components/JournalEntry.vue 处理昨天的任务、快速记录与写入复核。src/components/HoverNote.vue 只读取预览，src/native.ts 处理原生日记事件，src/legacy.ts 导入允许的旧配置项。
- tests/upgrade.test.mjs 和 tests/journal.test.mjs 使用模拟内核检查写入边界。发布前仍需在临时笔记本测试思源真实接口，包括跳转、补记、取消创建、跨年、闰日和回退。
- 在独立的思源 3.9.0 测试工作空间完成桌面网页端测试，并用手机尺寸的思源移动网页端打开已有日记并追加随记。截图中的文字为演示内容。未对个人工作空间、原生手机应用、多端同时写入或第三方主题作验证。

## v1.3.0 维护说明

- src/desk.ts 与 src/components/ReviewDesk.vue 提供时间轴、待办及复盘。src/review.ts 按选定时间范围读取日记，按月查询索引，每批最多并行读取三篇正文。只在打开、切换范围、刷新或保存前复核时读取。
- 报告写入前核对来源、日期与目标。使用原生超级块追加并回读确认。分类文档不占用周记或月记的周期标记。模板和历史配置标识保持兼容。
- tests/review.test.mjs 覆盖跨年周、跨三个月的 30 天范围、分类隔离、同名任务、目标冲突及写入保护。真实工作空间测试使用隔离的思源 v3.9.0 内核和演示日记。
