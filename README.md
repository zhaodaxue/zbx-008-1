# 线香切段长度逐刀自检

手工制香坊学员练习用的纯浏览器应用，用于线香切段长度的逐刀自检。

## 功能特性

- **三级判定系统**
  - ✅ Aligned：误差 ≤ 1.5mm
  - ⚠️ Skew：误差 ≤ 3mm
  - ✗ Waste：误差 > 3mm

- **连续 Waste 重计规则**
  - 连续 2 刀 Waste 自动触发重计
  - 从上一合格刀开始重新录入
  - 重计的刀会以斜线标记并显示"重计"

- **数据持久化**
  - 进度自动保存到浏览器本地存储
  - 刷新页面后自动恢复
  - 记录个人最少 Waste 纪录

- **操作控制**
  - 回退上一刀（支持撤销重计操作）
  - 重置当前所有进度
  - 完成后可开始新一轮

## 判定规则示例

| 目标长度 | 实测长度 | 误差 | 判定 |
|---------|---------|------|------|
| 100mm   | 101.2mm | 1.2mm | Aligned ✓ |
| 100mm   | 102.5mm | 2.5mm | Skew ⚠ |
| 100mm   | 103.6mm | 3.6mm | Waste ✗ |

## 如何替换规格 JSON

### 1. 文件位置
规格文件位于项目根目录的 `spec.json`。

### 2. JSON 结构说明

```json
{
  "name": "规格名称（显示在页面上）",
  "description": "规格描述说明",
  "cuts": [
    {
      "target": 100.0,
      "tolerance": 3.0
    },
    {
      "target": 95.0,
      "tolerance": 3.0
    }
  ]
}
```

### 3. 字段说明

| 字段 | 类型 | 说明 |
|------|------|------|
| `name` | string | 规格名称，会显示在页面标题处 |
| `description` | string | 规格描述，供参考 |
| `cuts` | array | 刀次数组，按顺序定义每一刀 |
| `cuts[].target` | number | 该刀的目标长度（毫米） |
| `cuts[].tolerance` | number | 该刀的允许误差（毫米），仅供参考显示，实际判定阈值固定为 1.5mm / 3mm |

### 4. 修改步骤

1. 打开 `spec.json` 文件
2. 修改 `name` 字段为新规格的名称
3. 修改 `cuts` 数组，按顺序定义每一刀的目标长度
4. 保存文件
5. 刷新浏览器页面即可生效

> **注意**：修改 `spec.json` 后，如果当前有未完成的进度，系统会保留进度但使用新的规格。建议重置进度后再使用新规格。

### 5. 自定义刀数

可以定义任意刀数，不一定是 12 刀。系统会根据 `cuts` 数组的长度自动调整总刀数。

### 6. 示例：新规格模板

```json
{
  "name": "高级线香规格 · 8刀",
  "description": "进阶练习用，长度更短，精度要求更高",
  "cuts": [
    { "target": 60.0, "tolerance": 2.0 },
    { "target": 55.0, "tolerance": 2.0 },
    { "target": 50.0, "tolerance": 2.0 },
    { "target": 45.0, "tolerance": 2.0 },
    { "target": 40.0, "tolerance": 2.0 },
    { "target": 35.0, "tolerance": 2.0 },
    { "target": 30.0, "tolerance": 2.0 },
    { "target": 25.0, "tolerance": 2.0 }
  ]
}
```

## 部署说明

本应用为纯静态页面，无需服务端。

### 本地运行

使用任意静态文件服务器即可，例如：

```bash
# Python 3
python -m http.server 8000

# Node.js (需要 http-server)
npx http-server -p 8000
```

然后在浏览器访问 `http://localhost:8000`

### 静态访问

将所有文件（`index.html`、`styles.css`、`app.js`、`spec.json`）放在同一目录，直接用浏览器打开 `index.html` 即可使用。

> **注意**：部分浏览器的安全策略可能限制直接通过 `file://` 协议加载 JSON 文件。如果遇到此问题，请使用本地服务器运行。

### Docker 镜像构建

```dockerfile
FROM nginx:alpine
COPY . /usr/share/nginx/html/
EXPOSE 80
```

构建命令：
```bash
docker build -t xiangfang-inspection .
docker run -p 8080:80 xiangfang-inspection
```

## 本地存储说明

应用使用浏览器 `localStorage` 存储以下数据：

| 键名 | 说明 |
|------|------|
| `xiangfang_spec` | 缓存的规格数据 |
| `xiangfang_progress` | 当前进度数据 |
| `xiangfang_best_record` | 个人最少 Waste 纪录 |

如需清除数据，在浏览器控制台执行：
```javascript
localStorage.removeItem('xiangfang_progress');
localStorage.removeItem('xiangfang_best_record');
```

## 文件结构

```
.
├── index.html      # 页面结构
├── styles.css      # 样式文件
├── app.js          # 业务逻辑
├── spec.json       # 规格定义
└── README.md       # 说明文档
```
