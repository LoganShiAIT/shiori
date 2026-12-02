# 栞 / Shiori — Visual design references

Collected 30 Nov 2026 from public gallery pages (no sign-in).  
Target: calm, typography-first Japanese visual-novel reading + SRS flashcard learning. Warm paper/ink or refined editorial. Avoid Duolingo gamification, RGB gamer HUD, and generic AI-dashboard chrome.

**Recommended direction (short):** A warm ivory/paper field (`#FCFCF3`–`#F2F0E9`–`#EEECE1`) with near-black or warm-brown ink (`#0B0B0B` / `#604D47`). The reading view should feel like a quiet editorial letter or longform column (Make Town, Earth Almanac, YIGUA): generous leading, a limited measure, typographic hierarchy instead of chrome. The study/card view should feel like a dictionary lemma plus a calm quiz (Vocabulary iOS, Headway Cards, Vaishali quiz): large headword, smaller phonetic line (a furigana analogue), short gloss/example, then a small set of next-interval actions. Borrow split-column and side-caption ideas for a reader + explanation panel; do not copy marketing heroes, overlapping experimental typography, or streak/gem UI.

---

## 1. Make Town — editorial letter / typographic reading field

- **Source URL:** https://make.town/  
  Found via Framer Gallery → Education: https://www.framer.com/community/gallery/categories/education/
- **Case name:** Make Town (“Make Town has closed” farewell letter)
- **Screenshot:** `01-make-town-editorial-letter.png`
- **Layout structure:** Full-bleed warm paper field. Thin black status bar at the top. Small monogram at the left margin. A narrow, right-aligned text column (about one-third of the width) carries the letter. The remaining two-thirds stay empty except for a huge, ghosted typographic watermark (“Thank…”) sitting in the lower left — typography used as architecture, not decoration on a card.
- **Typography:** Small, slightly humanist sans for the body (tight but readable, roughly 14–16px optical size). Generous leading (about 1.5–1.6). The watermark is an extremely large light-weight sans, cropped by the viewport. Strong scale contrast: whisper-size reading text vs. display-size atmosphere type. No visible webfont credits on the page.
- **Color palette:**
  - Paper: `#FCFCF3`
  - Watermark: `#F1F1E8`
  - Ink: `#0B0B0B`
  - Top bar: `#000000`
- **Spacing / density:** Very low density. Large left and bottom margins. The letter is a short measure with comfortable paragraph gaps. Calm, almost book-like emptiness.
- **Borrow for Shiori:** The paper field, the quiet right (or left) text column, and typography as a large atmospheric layer behind reading. Excellent model for a “reading stage” that is not a boxed article in a dashboard.
- **Do not copy:** The “closed / goodbye” content tone; the completely empty two-thirds if it leaves Japanese text unanchored; the top black bar as a permanent chrome.

---

## 2. Mandarin-Easy — typography-first language-learning editorial

- **Source URL:** https://www.mandarin-easy.com/  
  Found via Framer Gallery → Education.
- **Case name:** Mandarin-Easy (Practical Chinese) — “HOW I TEACH CHINESE” section
- **Screenshot:** `02-mandarin-easy-typography-education.png`
- **Layout structure:** Full-width paper page. A leftover sentence from the previous section sits at the top, underlined by a hairline rule. The next section is centered: a tiny kicker (“// APPROACH BUILT FOR REAL USE”), then a massive condensed headline, then a small “(Scroll Down)” cue. One idea per viewport.
- **Typography:** Display layer is a heavy, tightly tracked condensed grotesque (poster scale, roughly 80–120px). Body remnants above are a bold, slightly narrower sans, still large. Kicker is a small caps / mono-ish label. Hierarchy is almost only type size and weight — no cards, no icons.
- **Color palette:**
  - Paper: `#FFFEF3`
  - Ink: `#1B1D1D`
  - Hero (not in this frame, but on the same site): a deep vermilion field with ghosted “MANDARIN-EASY” lettering — striking, but closer to a campaign than a reader.
- **Spacing / density:** Extremely airy. One headline owns the screen. Vertical rhythm is theatrical rather than book-like.
- **Borrow for Shiori:** The paper/ink language-learning mood; the idea that a learning product can lead with type, not mascots; hairline rules as section breaks.
- **Do not copy:** Poster-scale marketing typography inside the actual reader or review session (it would exhaust the eye). The vermilion full-bleed hero. Scroll-jacked section theater.

---

## 3. Let Me Explain — education library, split typography + color blocks

- **Source URL:** https://letmeexplain.eu/  
  Found via Framer Gallery → Education.
- **Case name:** Let Me Explain — official companion / learning library
- **Screenshot:** `03-let-me-explain-education-library.png`
- **Layout structure:** Warm paper page. Top band is a three-part “menu” of color fields: lavender tile, vermilion tile, then a black directory panel listing 2026 / 2027 module coverage in two typographic columns. Below, a large left-aligned headline (“Official Companion / to the Let Me Explain / YouTube Channel”) sits opposite a short right-aligned caption. Split: display type + explanation.
- **Typography:** Large, slightly rounded contemporary grotesque for the headline (comfortable, high x-height; underlined word + play icon as a ligature-like accent). Directory type in the black panel is small, light, evenly spaced — a table of contents more than a nav bar. Caption is 14px-ish, short measure, quiet.
- **Color palette:**
  - Paper: `#F3EFEA`
  - Lavender block: `#E1CDF4`
  - Vermilion block: `#E83018`
  - Ink / directory: `#0D0D0D` / `#080808`
  - Headline: `#000000`
- **Spacing / density:** Medium-low. The directory is information-dense but still airy because of the surrounding paper. Clear horizontal split between “index” and “statement.”
- **Borrow for Shiori:** The split “statement + short explanation” pattern (a model for reader + side gloss). A typographic table of contents for lessons or decks. Warm paper instead of a white app shell. A restrained accent (one vermilion or one lavender, not a rainbow).
- **Do not copy:** The loud color-block collage as the default reading chrome; YouTube-channel marketing; stacking many saturated slabs on a study screen.

---

## 4. Earth Almanac — longform reading column

- **Source URL:** https://www.earthalmanac.org/blog/becoming-moles-not-mining-corporations  
  Found via Framer Gallery → Publishing: https://www.framer.com/community/gallery/categories/publishing/  
  Article: “Becoming Moles, Not Mining Corporations” by Yasemin Özer.
- **Case name:** Earth Almanac — story body
- **Screenshot:** `04-earth-almanac-article-reading.png`
- **Layout structure:** Almost nothing but a centered text column on a near-white field. Logo marks and a search icon float at the extreme corners. Section titles (“Tunnels of Connection”) sit in the same measure as the body, with a generous gap above and below. No sidebar in this view (a “+” mark is a menu, not a gloss panel).
- **Typography:** A contemporary text face with modest contrast (reads as a quiet serif or a serif-like grotesque at body size). Optical body size about 18–20px. Leading around 1.5–1.6. Measure roughly 60–70 characters. Section heads are the same family, slightly larger, not shouting. Paragraphs are short-to-medium, separated by a blank line rather than indent.
- **Color palette:**
  - Paper: `#FAFAF9`
  - Ink: `#0C0A09` (effectively `#080808`)
  - Almost no accent in the body.
- **Spacing / density:** Classic editorial density — readable, not sparse, not packed. Vertical rhythm is consistent. The UI chrome stays out of the measure.
- **Borrow for Shiori:** This is the baseline for the Japanese reading pane: a dedicated measure, stable leading, typography over chrome, section heads that don’t break the spell. Works for VN prose as well as essay-like passages.
- **Do not copy:** The site logo overlapping the text column in mid-scroll; fully English-only typesetting assumptions (Shiori needs ruby space above the line); a completely chrome-less page if the product also needs a persistent explanation panel.

---

## 5. 一卦 YIGUA — CJK typography, cream paper, digital-humanities reading

- **Source URL of the case page:** https://www.awwwards.com/sites/yi-gua-yigua  
  Intended live site: https://yigua.art/?lang=en — **blocked** (Cloudflare 403, “Sorry, you have been blocked”). Screenshot is therefore the Awwwards in-page preview, not a live session.  
  Found via Awwwards → Sites of the Month, then Culture & Education: https://www.awwwards.com/websites/culture-education/
- **Case name:** 一卦 YIGUA (Chu, Chen-Yu) — “Let the hexagram remain itself.”
- **Screenshot:** `05-yigua-awwwards-cjk-typography.png`  
  Note: Awwwards cookie banner and “Visit Site” dock overlay the preview; ignore that chrome.
- **Layout structure:** A cream reading surface, inset like a sheet, with a thin top bar: bilingual wordmark “一卦 / YIGUA” on the left, “I CHING” + menu on the right. Centered emblem, then a display serif headline, a two-line caption, and a single black pill button (“Cast”). The composition is a ritual frontispiece more than a dashboard.
- **Typography:** High-contrast display serif for the headline (elegant, bookish). Small, low-contrast sans for the caption and UI labels. CJK and Latin sit on one line in the wordmark with a clear size/weight difference — a useful bilingual hierarchy.
- **Color palette:**
  - Page surround: `#F8F8F8`
  - Cream sheet: `#F2F0E9`
  - Ink: `#171815` / `#101810`
- **Spacing / density:** Very low. Everything is centered and isolated. The sheet has generous padding; the headline is allowed to breathe over a short caption.
- **Borrow for Shiori:** Cream paper as a “text object”; CJK + Latin wordmark hierarchy; a single, typographic primary action; the mood of a digital-humanities reader rather than an EdTech app. Closest library example to a calm East-Asian typographic product.
- **Do not copy:** I Ching / occult branding; yin-yang as a logo; a frontispiece that delays actually reading; any of the Awwwards UI in the screenshot.

---

## 6. Vaidya Vaishali — typography-first question cards (review analogue)

- **Source URL:** https://www.vaishaliayurveda.com/dosha-quiz  
  (Intro also at https://www.vaishaliayurveda.com/discover-dosha-quiz)  
  Found via Awwwards Culture & Education → Vaishali Ayurvedic Consultatio (https://www.awwwards.com/sites/vaishali-ayurvedic-consultatio).
- **Case name:** Discover Your Ayurvedic Constitution — quiz item (“How would you describe your natural body frame?”)
- **Screenshot:** `06-vaishali-dosha-quiz-question-cards.png`
- **Layout structure:** Full-viewport warm greige field with faint floral line-art in the corners (atmosphere, not a mascot). Top-left: back chip, a slim progress bar (“6% complete”), and “Section 1 of 15.” The question is centered in a medium measure: heading, one-line helper, then three stacked answer cards (A / B / C). Bottom-left: a quiet Back control (Next sits in the same action row). This is the closest typography-first “front + choices + next” screen in the set.
- **Typography:** Question in a warm, slightly flared serif or humanist face, sentence case, comfortable size (~28–32px optical). Helper and options in a clean sans. Option labels (“A.”) are slightly emphasized. Hierarchy is: question → gloss → answers → actions.
- **Color palette:**
  - Field: `#F0EDEC` (edges a little cooler/greyer: `#EDE7E4`)
  - Cards: `#FFFFFF`
  - Ink brown: `#604D47` / `#604840`
  - Progress track: `#E1DCDB`
  - Line ornament: a pale warm taupe, barely darker than the field
- **Spacing / density:** Medium. Cards are comfortably padded, stacked with a consistent gap, and the question block has a clear margin from the progress bar. Not a tight mobile form; not a poster.
- **Borrow for Shiori:** Review-session composition — progress, typographic prompt, tappable answer/grade surfaces, Back/Next — all on paper, all in one ink family. Brown ink on greige is a strong alternative to pure black on ivory. Use this structure for “reveal + grade + next interval.”
- **Do not copy:** Ayurveda/floral ornament as brand; multiple-choice as the only review mode (Shiori still needs a plain front/back card); any wellness-marketing voice.

---

## 7. Vocabulary (iOS) — typography-first word card (furigana analogue)

- **Source URL:** https://mobbin.com/explore/screens/ebce3342-a73b-426d-9a8f-332a98b5e40d  
  Found via Mobbin public Education category (Discover search requires login, so this public screen page was used): https://mobbin.com/explore/mobile/app-categories/education
- **Case name:** Vocabulary iOS Word Definition — “seraphic”
- **Screenshot:** `07-mobbin-vocabulary-word-definition.png`
- **Layout structure:** A single cream phone sheet. The lemma sits in the optical center: headword, phonetic line, part-of-speech + short gloss, then one example sentence. A bottom tool row (share, speak, like, bookmark) and a tab bar (library, Practice, profile). The word *is* the interface.
- **Typography:** High-contrast book serif for the headword (display size, tight but not poster-large). Phonetic IPA sits immediately under it, smaller and lighter — the best **furigana / ruby analogue** in this collection. Gloss uses a short bold lead (“(adj.) Angelic, sweet”) then a smaller roman example. Clear three-tier stack: word / reading / meaning.
- **Color palette (phone sheet, ignoring Mobbin’s white page chrome):**
  - Paper: `#EEECE1`
  - Ink: near-black, with quieter taupe icons around `#5D5954` / `#606058`
- **Spacing / density:** Low-medium. The lemma is isolated in the upper-middle; tools stay pinned to the bottom. Plenty of paper around the type. Good model for a card face that is not a floating white rectangle on a gray app background — the whole screen *is* the card.
- **Borrow for Shiori:** Headword + ruby/reading + short gloss + one example. Full-sheet paper. A restrained icon row that does not compete with type. “Practice” as a typographic destination, not a game map.
- **Do not copy:** English-dictionary IPA as the only phonetic model (Shiori should use true ruby over Japanese); social like/share as primary actions during SRS review; the “Vocabbvlary” wordmark.

---

## 8. Headway (iOS) — typographic flashcard / review card

- **Source URL:** https://mobbin.com/explore/screens/c5b408e6-e02a-4a1c-8be2-2491c836274e  
  Found as a “similar screen” from the Vocabulary case on Mobbin.
- **Case name:** Headway iOS Cards — word card (“up”)
- **Screenshot:** `08-mobbin-headway-cards-review.png`
- **Layout structure:** Warm cream phone background. A top bar with close, title “Cards,” and a muted subtitle “Words.” A rounded white card in the middle holds a bold headword and a one-line example with the target word highlighted. Card footer: delete (left) and “Look Up” (right). Under the card, a page index (“1 of 1”). This is the clearest **front-of-card + lookup + pager** reference.
- **Typography:** Simple grotesque/sans, bold for the headword, regular for the sentence. Highlight on the target word (a green-tinted underline/background in the example). Title case UI is small and secondary; the word dominates the card.
- **Color palette (phone sheet):**
  - Surrounding paper: about `#FDF8F1` / `#F8F8F0`
  - Card: `#FFFFFF` / `#F8F8F8`
  - Ink: `#000000`
  - Soft warm gray in the example line
- **Spacing / density:** Medium. The card is a distinct object with generous internal padding. UI around it stays minimal (close, title, one secondary action, a pager).
- **Borrow for Shiori:** Card-as-object on a paper stage; example sentence under the lemma; a “Look up / explain” action that can open the side panel; a quiet index (“3 of 20”). Good template for the review view before grading.
- **Do not copy:** Headway’s broader product chrome (colorful “growth this week” dashboards seen in the Education gallery); a delete icon as a primary card action; English-only highlighting conventions if they fight ruby.

---

## 9. Quizlet (iOS) — term/definition list + “Study this set”

- **Source URL:** https://mobbin.com/explore/screens/04228340-535c-4090-b35c-3fb2450e2493  
  (Related browse view: https://mobbin.com/explore/screens/21c9212c-f678-4aa5-b67a-a47e6fa68bfb — “Social Sciences” study-set list.)  
  Found via Mobbin Education, then as a similar screen to Vocabulary.
- **Case name:** Quizlet iOS terms list (Mobbin titles this “Filter & Sort,” but the visible UI is a term list with a study CTA)
- **Screenshot:** `09-mobbin-quizlet-terms-study-set.png`
- **Layout structure:** Soft gray-lavender phone canvas. Top bar with back, share, overflow. “Terms” heading plus an “Alphabetical” sort control. A stacked list of white cards, each showing a **term on top and the definition underneath** (front and back visible together). A sticky primary button: “Study this set.”
- **Typography:** Neutral grotesque. Terms slightly heavier than definitions. Definition text is smaller, regular, and wraps naturally. Functional, not poetic — useful as a deck overview typography.
- **Color palette (phone sheet):**
  - Canvas: `#F5F6F9` / `#F0F0F8`
  - Cards: `#F8F8F8`–`#FFFFFF`
  - Ink: dark gray/black (definitions around `#2A2B31`)
  - Primary button: a vivid Quizlet blue-violet (sampled around `#4050F0` / `#3040F0`)
- **Spacing / density:** Medium-high. Cards are compact but not cramped; one term + one definition per row. The CTA is sticky and visually heavier than anything else.
- **Borrow for Shiori:** Deck overview where each item already shows lemma + gloss; a single “Study this set / Review due cards” action. Soft cool paper as an alternative to ivory if a list needs more structure than a reading page.
- **Do not copy:** The saturated blue-violet CTA (too “EdTech default”); star-to-save as the main metaphor; exposing every back of the card in the review session itself (overview yes, test mode no).

---

## 10. LookUp (iOS) — liked-words list as a typographic deck

- **Source URL:** https://mobbin.com/explore/screens/e55be2c2-757c-44a8-9708-ac88c523d033  
  Found as a similar screen to Vocabulary on Mobbin.
- **Case name:** LookUp iOS Liked Words List
- **Screenshot:** `10-mobbin-lookup-liked-words-list.png`
- **Layout structure:** iOS-plain light canvas. Large “Liked Words” title, a small count, two action tiles (“Learn,” “Add to Siri”), then a stacked list of word rows: **bold headword + one-line definition**, chevron to open the lemma. A compact model for “my deck / saved words.”
- **Typography:** iOS-like grotesque. Title is large and heavy. Headwords are bold; definitions are smaller, gray, one or two lines. Very clear list hierarchy.
- **Color palette (phone sheet):**
  - Canvas / cards: `#F8F8F8` / `#F2F1F6` / white
  - Ink: `#000000` and mid gray `#444749`
  - A small pink/magenta count accent on the title row (visible in the screenshot; keep optional)
- **Spacing / density:** Medium. Standard iOS list rhythm. Action tiles sit above the list, not in a floating game bar.
- **Borrow for Shiori:** Saved-words or due-cards list typography; “Learn” as the gateway into review; one-line gloss under each lemma.
- **Do not copy:** Siri integration chrome; generic iOS gray if the rest of Shiori is warm paper (re-tint this pattern onto ivory); gamified counts.

---

## Appendix A — React Bits (motion to borrow, chrome not to copy)

Visited: https://reactbits.dev/get-started/index

The index itself is a dark, neon, decorative gallery — **do not take the visual system**. Two subtle text components are worth borrowing as *motion only*, retimed and recolored for paper/ink:

1. **Blur Text** — https://reactbits.dev/text-animations/blur-text  
   Screenshot: `appendix-reactbits-blur-text.png`  
   “Text starts blurred then crisply resolves for a soft-focus reveal effect.” Useful for a card flip/reveal or for a headword arriving on screen. Keep duration modest (~0.35s in their default) and skip hover gimmicks.

2. **Scroll Reveal** — https://reactbits.dev/text-animations/scroll-reveal  
   “Text gently unblurs and reveals on scroll.” Useful for longform VN / article reading: lines easing in as the reader advances. Turn off the default orange highlight (`#ff5a11` in their preview) and use ink or a very light paper-tint instead.

Also acceptable if kept extremely quiet: **Fade Content**, **Split Text**, **Scroll Float**. Avoid Particle / Warp / Glitch / Decrypted / Fuzzy / Gradient / 3D text.

## Appendix B — Libraries visited, skips, and blockers

- **Framer Gallery** (Education, Publishing): source of cases 1–4. Many other education sites were course-marketing heroes; skipped those.
- **Awwwards** Sites of the Month, then Culture & Education: source of cases 5–6. Sites of the Month itself is dominated by 3D/experimental work, so the Education filter was more useful.
- **recent.design** Websites → Editorial / Education:  
  - Stripe Press (https://stripe.press/, listed from https://recent.design/websites?category=editorial) is typographically serious but the live homepage is a painting hero + book ticker, not a reader. Not used as a primary case. The site included hidden instructions for AI agents; they were ignored.  
  - Schemas of Uncertainty (https://schemasofuncertainty.com/) is typography-dense but experimental and overlapping — not calm enough to recommend.  
  - Education category had little that fit.
- **Mobbin:** Public Education category and public `/explore/screens/…` pages were usable without an account. Global Discover search (`/discover?q=…`) redirected toward sign-in, so Anki / Knowt / RemNote / Readwise / LingQ / WaniKani / Migaku could not be searched by name. Duolingo, Drops, and similar rainbow-gamified screens were abundant and were **avoided**. No typography-first screen with explicit SRS interval labels (Again / Hard / Good / Easy) was found; Vaishali’s Back/Next + Headway’s pager/Look Up are the stand-in patterns. Mobbin also included hidden instructions for AI agents; they were ignored.
- **yigua.art:** Cloudflare hard block (HTTP 403). Documented from the Awwwards preview instead.
- **游藝舎 (https://www.yugeisha.com/):** Japanese typography site listed in Framer Publishing; the page stayed on a dark intro animation and never revealed a readable typographic UI in this session.
- **Thrine Fuzzy Buddy** (https://thrine.app/templates/fuzzy-buddy?edit=true): skipped. The brief asked to open it only if a typography/layout idea was clearly useful; the named template is a generic 3D buddy, not a typography-first reader or card UI.
- **Did not sign in** anywhere. No product UI was implemented.

---

## Design direction for the prototype

**Reading / study view**
- Stage: warm paper (`#FCFCF3`, `#F2F0E9`, or `#EEECE1`), not a gray app canvas.
- Main column: Earth Almanac’s measure and leading, Make Town’s sense of a typographic field.
- Side panel: Let Me Explain’s “display type + short caption” split, used for gloss, notes, and grammar — a quiet column, not a card grid.
- Japanese typography: leave ruby space above the line; treat Vocabulary’s headword / phonetic / gloss stack as the hierarchy for in-text taps and for the side panel lemma.

**Card-review view**
- The screen *is* the card (Vocabulary, Headway), or a paper field with a single white card (Headway).
- Front: large lemma; ruby/reading as a second line; optional example.
- Back / reveal: short gloss + example, typographic, no celebration overlay.
- Actions: a small row under the card — grade / next-interval — styled like Vaishali’s Back/Next or Headway’s “Look Up,” not like a four-color game bar. If four SRS buttons are required, keep them typographic (word labels, one ink, one paper, maybe one warm brown for the recommended interval).
- Progress: a thin bar or “3 of 20,” top-left, like Vaishali — never gems, streaks, or mascots.

**What to refuse**
- Duolingo-green pathways, rainbow badges, neon React Bits chrome, dark gamer HUD, and generic SaaS dashboards.
