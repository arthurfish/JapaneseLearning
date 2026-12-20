# MiniMax 日语语音合成（TTS）说明

本文档记录本仓库使用 MiniMax 同步语音合成（T2A HTTP v2）生成日语单词、例句与情景朗读音频的配置、计费规则、批量实践与避坑要点。

## 1. 密钥与接口

- **本地密钥**：存于 `resources/Minimax-api-key.txt`（已被 `.gitignore` 忽略，**切勿提交或写入仓库文档**）。
- **官方文档**：链接存于 `resources/Minimax-doc.txt`（https://platform.minimax.cn/docs/api-reference/speech-t2a-http ）。
- **同步接口**：`POST https://api.minimax.cn/v1/t2a_v2`
- **鉴权头**：`Authorization: Bearer <API_KEY>`

## 2. 模型、音色与标准参数

### 模型与单价

| 模型 | 单价（元/万字符） | 适用场景 |
| --- | ---: | --- |
| `speech-2.8-turbo` | 2.00 | **日常推荐**：批量生成单词、例句与练习音频，性价比高 |
| `speech-2.8-hd` | 3.50 | 精听小剧场、长段情景对话，自然度与情感起伏更佳 |

### 实测日语系统音色

| `voice_id` | 风格 | 推荐用途 |
| --- | --- | --- |
| `Japanese_CalmLady` | 清晰标准女声（接近教材原声/播音员） | 单词、例句、校园/日常朗读 |
| `Japanese_GentleButler` | 自然沉稳男声（日剧质感） | 职场对话、电话情景、男声朗读 |
| `Japanese_OptimisticYouth` | 轻快年轻男声 | 轻松日常对话 |

### 推荐请求体示例

```json
{
  "model": "speech-2.8-turbo",
  "text": "もう少し、ゆっくり話してください。",
  "stream": false,
  "language_boost": "Japanese",
  "subtitle_enable": true,
  "voice_setting": {
    "voice_id": "Japanese_CalmLady",
    "speed": 0.92,
    "vol": 1.0,
    "pitch": 0
  },
  "audio_setting": {
    "sample_rate": 32000,
    "bitrate": 128000,
    "format": "mp3",
    "channel": 1
  }
}
```

- 响应中 `data.audio` 为 hex 编码的音频流，解码为二进制即可直接写入 `.mp3`。
- 开启 `"subtitle_enable": true` 后，响应会返回 `data.subtitle_file`（JSON 链接），包含每句精确的 `time_begin`、`time_end`（毫秒）、`text_begin`/`text_end`（字符偏移）和 `pronounce_text`（实际读音假名，可用于自动校验读音）。

## 3. 计费规则与省钱要点

计费以响应中的 `extra_info.usage_characters` 为准：

1. **字符折算规则**：
   - 每个**汉字**计为 **2 字符**。
   - **平假名、片假名、英文、数字、标点、空格与控制标签**均按 **1 字符/字** 计费。
2. **不要滥用 `<#x#>` 停顿标签**：
   - `<#0.6#>` 虽能插入 0.6 秒静音，但本身会按 **7 个计费字符** 计入账单。
   - 批量打包音频精灵时，直接用句号 `。` 分隔并开启 `subtitle_enable: true` 即可拿回每条的精确毫秒时间戳，无需额外插入停顿标签。
3. **单词直接传纯假名更省更准**：
   - 假名只算 1 字符（汉字算 2 字符），同时能避免口语多音读偏移。
4. **成本参考**（150 词 + 150 例句 + 4 篇小剧场，去停顿标签）：
   - `speech-2.8-turbo` 约 **¥0.85**；仅单词 + 小剧场约 **¥0.35**。
   - `speech-2.8-hd` 约 **¥1.50**（若大量插 `<#0.6#>` 会涨到 ¥2.2+）。

## 4. 批量生成与限速实践

- **RPM 限速**：标准账号实测约 **20 RPM**（超速返回 `status_code: 1002`）。建议串行控速（请求间隔 ≥ 3.2 秒）或低并发加退避重试。
- **音频精灵打包（推荐）**：将 15 个单词或 15 条例句合并为 1 次请求（开启 `subtitle_enable: true`），按返回的 `text_begin` / `text_end` 映射到每条的 `[time_begin, time_end]`，前端用 HTML5 `Audio` 定位播放即可：
  - 300 条素材只需 ~20 次 API 请求（约 1 分钟跑完，不触发 RPM 限速）。
  - 同时比对 `pronounce_text` 与词库假名，可直接自动验收读音准确率。

## 5. 日语合成实测避坑

1. **避免同词“汉字＋假名”连续成串输入**：在单条长请求里反复排列如 `留学生、りゅうがくせい。…七時、しちじ。…` 容易诱发自回归复读循环（实测出现持续几十秒复读）；单词和例句保持干净单次输入即可完全避免。
2. **强制指定 N5 教材标准读音时直接传假名**：例如 `七時` 在口语中常被读成 `ななじ`，若需严格锁定 N5 教材音 `しちじ`，直接传 `しちじ`（以及短字/量词如 `なん`、`じ`、`ひと`、`せ`、`め` 也推荐直接传假名）。
3. **中英日双语讲解需分音色合成**：用日语音色直接念中文会带日式口音，中夹单个假名易含糊；制作双语音频应将中文与日语段落分别调用对应语言音色。
