# PaperCollider · 渐进式架构与代码地图

> v2.0｜这是学习阶段的工程约定，而非声称已经实现的目录。仅当前版本生效；后续结构是预案，达到相应版本后才建立。最终需求以 PRD v1.1 为准。

## 1. 通用约束

- 先定职责后生成；同类功能沿用已有结构，业务规则只有一个权威实现。命名清楚，方法以单一任务为主，避免无必要的抽象、重复和静默吞错。
- 每次设计计划列出新增/修改文件、理由、调用链、数据流、依赖、异常、测试；不批准不改。不随意改目录、删功能、换框架、引入依赖或扩大范围。
- 目录、类名、签名不是越多越好。必要时增加模块，先解释为什么现有模块不合适。每次架构变更记录“原因—备选—决定—影响—回归测试”，再更新此文件。
- 代码注释解释业务原因、边界和非直观约束，不逐行翻译语法。少量清晰的普通循环优先于当前尚未学过的技巧。不要为了教学故意牺牲正确性、安全性或数据完整性。

## 2. V0.0—V0.1：纯 Java 控制台

```text
PaperCollider/
├── PRD.md / Learning.md / TASKS.md / ARCHITECTURE.md / AI_RULES.md
├── Progress.md / README.md / .gitignore
├── exercises/             # 小型教学示例，与正式业务隔离
└── src/
    ├── Main.java          # 入口、Scanner、菜单、显示结果
    ├── Paper.java         # 文献属性与对象自身约束
    ├── Claim.java         # 主张、所属论文、原始效应、方向、条件
    ├── PaperService.java  # 文献列表及 CRUD、关键词/年份搜索
    ├── ClaimService.java  # 主张列表、引用校验、条件筛选（Day 6 按需建）
    └── ComparisonService.java # 比较两条主张，返回分类与原因
```

Day 1 只建 Paper/Main；Day 5 才抽离 PaperService，Day 6–8 按需引入 Claim、ClaimService 和 ComparisonService。比较结果/方向枚举可在 Day 6–7 必要时新增独立文件。ClaimService 的引用校验依赖 PaperService 查询；删除有主张的文献先由 Main 协调检查，拒绝删除（下一阶段用数据库约束保障）；若将来需要原子业务入口再讨论服务协调，避免循环依赖。临时 Main 中的演示逻辑到 Day 5–10 随职责迁出，正式版本不得保留第二套比较/搜索实现。

**调用链示例**：Main 读取关键词 → PaperService.searchByTitle → 遍历集合、Paper.getTitle → 返回列表 → Main 打印。Main 不实现业务筛选；Service 不读键盘、不输出菜单；数据对象不持有全局列表。比较规则由 ComparisonService 负责，条件过滤由 ClaimService 负责。其他阶段文件名若与示例不同，须在代码地图登记，不建重复类。

**限制**：不引入数据库、Web、PDF、LLM SDK、反射、多线程；暂不用复杂 Stream、Lambda 和设计模式。可使用基本集合、枚举、异常。内存数据退出丢失属设计。初期虚构教学样例不是科研证据。

## 3. V0.2：增加持久化与 Maven

迁移为 `src/main/java/`、`src/test/java/`、`src/main/resources/`，按当前代码需要逐步建立 model、service、repository（或等价命名）。`db/` 保存 SQL 脚本；`data/` 数据文件忽略提交。PaperRepository、ClaimRepository 管理 SQL、连接和对象映射；Service 保持业务规则，Main 仍负责交互。两张表：papers、empirical_claims。使用参数化 SQL、资源关闭、外键验证、独立测试库；不在多个类重复 SQL。调用链 Main → Service → Repository → SQLite。

## 4. V0.3：Web 后端

建议按 Java package 组织 `controller/`、`service/`、`mapper/`（从 JDBC repository 逐步迁移）、`model/`、`dto/`、`config/`（有实际需求才建）。Controller 负责 HTTP 输入、状态码和响应；Service 负责业务、权限归属与事务边界；Mapper 只访问数据；DTO 定义 API 契约。不能为每个类自动创建接口、实现类、工厂；不能在 Controller 重写分歧规则。迁移第三张表 workspaces；先验证旧数据与课题归属。JDBC 与 ORM 迁移过程可暂时并存，但每个操作只有一条实际生产路径。保持本地单用户范围，不暴露未认证接口。

## 5. V0.4：Web 前端

```text
frontend/src/
├── App.tsx              # 页面组织、课题选择
├── components/          # PaperList、PaperForm、ComparisonPanel、ScopeLens 等
├── api/                 # paperApi、workspaceApi 等 HTTP 请求
└── types/               # Paper、Claim、ComparisonResult 等接口契约
```

按需要创建，组件不直接拼多个不一致的 URL；请求错误处理有一致约定。源数据一份，派生筛选不另存成相互矛盾的状态。复杂全局状态库暂不引入。数据链：用户事件 → 组件 → api → Controller → Service → Mapper → DB → JSON → React state → 视图。后端为数据与业务约束最终权威。

## 6. V0.5：PDF 与原文证据

后端新增 PDF 存储/解析职责（`pdf/` 或 service 子模块）：存储 id 与文件读写、文本提取、坐标转换分别清晰；前端 `PdfViewer` 管理页面和渲染，高亮转换与证据选择分离。新增 evidence_spans。统一坐标契约：基于实际显示裁剪区域、旋转后的左上原点、归一化 [0,1]；页码 UI 从 1 开始；明确底层坐标转换；多行可多个框。用自制 PDF 实测，不能只听 AI 说公式正确；无法定位时标记待核查。原文文件按归属读取、限制大小、禁止任意路径，不上传无权共享的内容。

## 7. V0.6：关系图谱与修订

新增 graph（构建图状态）、curation（拆分、合并、标签编辑、撤销）业务模块和 GraphCanvas 组件；沿用比较服务和证据阅读器。新增 variable_nodes、tension_pairs、curation_logs，累计七张表。先用易理解的快照/命令设计；事务边界在修订服务，日志、关联更新、必要的重算必须一致。原始证据不可被人工标签覆盖；前端用服务端确认后的状态更新，不把临时画布状态当数据库事实。样本量线宽不代表证据强度。

## 8. V1.0：模型集成与开题卡

新增 extractor（模型请求/结构化候选）、validator（输出校验）、task（解析阶段状态、异步、SSE）、gap（开题卡）职责。最后加 gap_cards，累计八张核心业务表；必要的关联表按约束另行设计。模型只提供候选：段落 id 与文本 → 结构化输出 → 校验归属/原句/枚举 → 人工确认 → 已有规则引擎 → 图状态。模型不能自行创造坐标、证据或科研结论。缺信息可输出不确定。密钥留后端环境配置，日志/Git/前端不出现；先用模拟响应测试。SSE 真实反映任务阶段，异常可查询和恢复。

## 9. 每次变更前填写（可写 Progress.md）

```text
当前 Day / 版本：
功能、输入、输出、失败条件：
现有入口和调用链：
计划修改文件及职责：
计划新增文件及必要性（没有则写无）：
是否变更数据/接口/依赖/架构：
我确认的测试（含异常或边界）：
批准范围：
实际 diff、测试证据、架构是否偏离：
```

本文件为约定，不是自动约束工具；必须通过审批、diff、测试落实。后续真实代码与预案不同时，先解释并记录决定，不能让 AI 静默把现状写成新规则。
