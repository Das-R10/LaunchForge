# Methodology F: Multi-Channel Launch Campaign Copy

Adapted from `CAMPAIGN_SYSTEM_PROMPT`, `CampaignCopyOutputSchema`, and `generateCampaignCopy` in `src/lib/ai/prompts/versions.ts`, `src/lib/types.ts`, and `src/lib/ai/engine.ts`.

---

## 1. Strict Grounding & Schema Constraints

All launch copy MUST derive strictly from the verified `ProductIntelligenceReport` and finalized storyboard/concept.

### Required Output Fields (`templates/campaign-copy.json`)
1. **`alternativeHooks`** *(Array of **exact length 3**)*
   - Three distinct opening hooks tailored to different scroll behaviors (pain-led, engineering proof-led, concise thesis).
   - Never repeat banned cliché phrases (`unlock the power`, `revolutionize`, `game-changer`, `seamless synergy`, etc.).
2. **`instagramCaption`** *(Instagram Reels / feed companion copy)*
   - Tagline + USP + concise call-to-action + destination URL/repo + crisp discovery hashtags.
3. **`linkedinAnnouncement`** *(Founder / product launch post)*
   - Executive opening (`productName` — `tagline`), concrete problem statement, bulleted summary of up to 3 **verified implemented** features (`• Feature: description`), explicit target audience, and link.
4. **`youtubeTitle`** & **`youtubeDescription`** *(YouTube / YouTube Shorts)*
   - Concise searchable launch title (`{productName} ... — {tagline}`).
   - Structured description combining `productOverview`, verified feature highlights, and CTA link.
5. **`productHuntTagline`** *(Hard limit: **<= 60 characters**)*
   - Crisp, jargon-free value proposition that fits Product Hunt's tagline field cleanly without truncation.
6. **`hashtags`** *(Array of **3 to 15** tags)*
   - Product tag (alphanumeric `#ProductName`), category tags (`#SaaS`, `#DevTools`, `#BuildInPublic`, `#ProductLaunch`, etc.).
7. **`shortDescription`** *(<= 220 characters recommended)*
   - Compact two-line directory/social meta summary derived from `productOverview`.

---

## 2. Thumbnail Prompt & Asset Companion
In LaunchForge (`src/app/api/projects/[id]/campaign/route.ts`), generating campaign copy also prepares a `16:9` campaign thumbnail grounded in `{productName}: {tagline}` and the project's `primaryColor` / `secondaryColor`.
- If an **Image** tool is available, generate a clean `16:9` hero thumbnail visual without garbled embedded text (or clean typographic lockup if requested).
- If no **Image** tool is available, provide the exact `16:9` thumbnail composition specification (`1920x1080`, palette, focal element, headline text).
