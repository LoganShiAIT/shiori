# 栞 · Shiori

在视觉小说式的日文对话里点一个词，旁边写下读音、意思和一句讲解，再把它折进书签。复习时一次只看一张卡片。

界面是中文，原文保持日文。这一轮没有账号，也没有云同步。牌组和复习进度写在浏览器的 IndexedDB 里，刷新还在。

## 运行

```bash
npm install
npm run dev
```

开发服务器在 [http://127.0.0.1:43123](http://127.0.0.1:43123)。

```bash
npm test
npm run build
npm run preview
```

`npm run build` 会做类型检查并打出生产包。词典数据会一起拷进 `dist/kuromoji-dict`，不需要另装日语环境。

## 现在能做什么

- **阅读** `/`：三篇原创对话（图工室、终电月台、旧书店）。正文带分词和振假名。点词打开旁注：词典形、读音、中文意思、这句里的用法。可以收入这个词，或收入整句。
- **粘贴**：自己的日文也可以读。人名用冒号，舞台说明用括号。剪贴板能读；从图片识别只留了接口，点开会说明还没接上。
- **复习** `/review`：FSRS（`ts-fsrs`，关闭了随机抖动）。按钮是 **重来 / 困难 / 一般 / 容易**。可以只看到期的，也可以全部过一遍。空格显示答案，`1` `2` `3` `4` 评分。
- **牌组** `/decks`：按叠列出卡片，可以移出、新建一叠，或导出 Anki 能导入的 TSV。

没有模型密钥时，讲解来自词表和活用规则，角上写着 **本地讲解**。不会假装已经连上模型。

可选的 OpenAI 兼容接口：

```bash
cp .env.example .env
```

填上 `VITE_LLM_API_KEY` 和 `VITE_LLM_BASE_URL` 之后重启。请求失败会退回本地讲解。

## 这一轮不做

- 不挂真的游戏，不读别人的存档
- 没有账号、登录、云同步
- 图片识别没有实现
- Anki 导出是纯文本，不带 FSRS 的记忆状态，也不是 `.apkg`
- 词表覆盖三篇原文、助词和一批常用词。原文之外的词仍有读音和词性，但义项可能写着「词表未收录」

样本对白是为栞写的，不要换成有版权的游戏台词。

## 下一步

1. 把本地词表换成可增量加载的日中词典，并给未登录词一个更稳的义项来源。
2. 接上真实的讲解模型，仍保留「本地讲解 / 模型讲解」的标注。
3. 剪贴板与 OCR 走同一条「读入原文」的接口，识别结果先给人改，再送去分词。
4. Anki 导出补上牌组名和基本的复习字段；真要互相同步再单做一轮。
5. 阅读进度、原文来源这些接口留在分词和制卡旁边，等有了明确的游戏或文本来源再接。

设计规范、产品说明和研究笔记在 `docs/`。四张验收截图：

- `docs/screenshots/01-reader-gloss.png` 阅读页，点中「補習」，旁注打开
- `docs/screenshots/02-review-front.png` 复习正面
- `docs/screenshots/03-review-back.png` 复习背面和四档
- `docs/screenshots/04-deck-list.png` 牌组列表
- `docs/screenshots/05-session-end.png` 这一遍看完之后
- `docs/screenshots/06-batch-add-or-empty.png` 还没点词时，以及「将加入 N 张」

## 目录

- `src/ui` 阅读、复习、牌组
- `src/lib/furigana.ts` `tokens.ts` 振假名和对齐
- `src/lib/explain.ts` 本地讲解
- `src/lib/schedule.ts` FSRS 调度
- `src/lib/cards.ts` 制卡
- `src/lib/ports.ts` 模型、剪贴板、图片识别的接口
- `src/data/samples.ts` 原创对白
- `src/data/lexicon.ts` 中文义项
