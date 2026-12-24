# NOVA FX Risk Copilot

> 面向跨境中小企业与资金团队的外汇风险执行台 · Bilingual FX risk desk for cross-border SMEs & treasury teams

新一代 **NOVA FX Risk Copilot** 前端与 Python 后端：替代原 Streamlit 版本，采用原生 HTML / CSS / JavaScript + Python 标准库，零第三方依赖，开箱即用。

## ✨ 功能特性

- **中英文双语**：整站文案、图表标签、提示语一键切换，选择持久化到 localStorage；支持 `?lang=zh|en`
- **实时风险台 Live Risk Desk**
  - 四组货币对：`USD/CNH`、`EUR/CNH`、`HKD/CNH`、`GBP/CNH`
  - 四因子风险评分：Market 35% / Macro 25% / Policy 25% / Knowledge 15%
  - 风险评分仪表盘、四维风险拆解、风险提示、30 日 K 线 + MA5 + 成交量
  - 风险偏好映射（阈值与套保比例可调，实时分段条预览）
  - 合同与发票审计（TXT / CSV 文本解析，PDF 走确定性模拟）
  - 口语化外汇助手：输入回款金额即可生成确定性执行单
- **策略回测 Strategy Backtest**
  - 月度美元收入敞口滑杆
  - 180 天净值曲线：无套保基准 vs NOVA 多因子动态套保
  - 量化指标对比：年化波动率、95% 历史 VaR、最大回撤、夏普比率、累计 CNH 回款
- **清晰的高科技风按钮**：Yahoo Finance 外链、放大图表、导出 CSV、数据源弹窗等

## 🗂 目录结构

```
index.html      页面结构（语义化 + data-i18n 双语绑定）
styles.css      深色高科技视觉系统（网格、光晕、玻璃态卡片、响应式）
app.js          前端逻辑：i18n、SVG 图表、交互、API 调用与本地回退
server.py       Python 标准库 HTTP 服务（静态资源 + JSON API，单端口）
engine.py       Python 确定性风险引擎（评分 / K 线 / 回测 / 审计 / 助手）
```

## 🚀 本地运行

**方式一：Python 后端 + 前端（推荐）**

```bash
python3 server.py
# 打开 http://127.0.0.1:8000
```

端口可通过环境变量指定：`PORT=8781 python3 server.py`

**方式二：纯静态**

直接双击打开 `index.html` 即可体验完整界面。此时前端使用内置的确定性本地引擎，不依赖后端。

## 🔌 API

| Method | Path | 说明 |
|---|---|---|
| GET | `/api/health` | 健康检查 |
| GET | `/api/bootstrap` | 全量初始化数据（四组货币对、K 线、权重、回测） |
| GET | `/api/desk?pair=USD/CNH` | 单组货币对实时快照 |
| POST | `/api/refresh` | 刷新快照 |
| POST | `/api/mapping` | 应用风险偏好映射 |
| POST | `/api/backtest` | 按收入敞口重算 180 日回测 |
| POST | `/api/audit` | 合同 / 发票审计 |
| POST | `/api/chat` | 口语化助手（返回确定性执行单） |

## 🧮 核心口径

- 综合得分 = `0.35 × 市场 + 0.25 × 宏观 + 0.25 × 政策 + 0.15 × 知识`
- 默认套保映射：得分 ≥ 70 → 80%；40–70 → 55%；< 40 → 30%
- 有效汇率 = `套保比例 × MA5 + (1 − 套保比例) × 即期`
- 回测指标：年化波动率 4.82% → 4.13%，最大回撤 -3.24% → -2.41%，夏普 0.42 → 0.83

## 🌐 在线演示

仓库启用 **GitHub Pages** 后，访问：`https://<你的用户名>.github.io/nova-fx-risk-copilot/`

开启方式：仓库 `Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: main / (root) → Save`。

> 静态演示使用内置确定性引擎；如需后端 API，请本地运行 `python3 server.py`。
> 支持 `?lang=zh` / `?lang=en` 指定初始语言。

## 📦 上传到 GitHub

```bash
cd nova-redesign
git init -b main
git add .
git commit -m "feat: NOVA FX Risk Copilot bilingual HTML UI + Python backend"
git remote add origin https://github.com/<你的用户名>/nova-fx-risk-copilot.git
git push -u origin main
```

## 📄 License

MIT
