import fs from "fs";
import path from "path";
import assert from "assert";
import { execFileSync } from "child_process";
import {
  CampaignCopyOutputSchema,
  CreativeConceptSchema,
  CreativeQualityReportSchema,
  ProductIntelligenceReportSchema,
  StoryboardOutputSchema,
  VisualStyleSchema,
} from "../src/lib/types";
import { evaluateCreativeQuality } from "../src/lib/ai/engine";

const ROOT = process.cwd();
const SKILL_DIR = path.join(ROOT, "launchforge-ai-skill");
const ZIP_PATH = path.join(ROOT, "launchforge-ai-agensi.zip");
const AUDIT_DOC = path.join(ROOT, "skill-build", "SOURCE_AUDIT.md");
const CAP_DOC = path.join(ROOT, "skill-build", "CAPABILITY_MAPPING.md");
const COMPAT_DOC = path.join(ROOT, "skill-build", "AGENSI_COMPATIBILITY.md");

function walkFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full));
    else out.push(full);
  }
  return out;
}

function parseFrontmatter(md: string): Record<string, unknown> {
  const match = md.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  assert(match, "SKILL.md missing YAML frontmatter delimiters");
  const lines = match[1].split(/\r?\n/);
  const result: Record<string, unknown> = {};
  let currentListKey: string | null = null;
  for (const line of lines) {
    if (!line.trim()) continue;
    const listItem = line.match(/^\s+-\s+(.*)$/);
    if (listItem && currentListKey) {
      const arr = (result[currentListKey] as string[]) || [];
      arr.push(listItem[1].trim());
      result[currentListKey] = arr;
      continue;
    }
    const kv = line.match(/^([a-zA-Z0-9_-]+):\s*(.*)$/);
    if (kv) {
      const [, k, v] = kv;
      if (v === "") {
        currentListKey = k;
        result[k] = [];
      } else {
        currentListKey = null;
        result[k] = v;
      }
    }
  }
  return result;
}

function extractMarkdownLinks(md: string): string[] {
  const links: string[] = [];
  const regex = /\[[^\]]+\]\(([^)#?\s]+)(?:#[^)]+)?\)/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(md)) !== null) {
    const target = m[1];
    if (!/^https?:\/\//i.test(target) && !target.startsWith("mailto:")) {
      links.push(target);
    }
  }
  return links;
}

function extractJsonBlocks(md: string): unknown[] {
  const blocks: unknown[] = [];
  const regex = /```json\s*([\s\S]*?)```/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(md)) !== null) {
    blocks.push(JSON.parse(m[1]));
  }
  return blocks;
}

async function run() {
  console.log("1. Checking required build & audit documents...");
  for (const p of [AUDIT_DOC, CAP_DOC, COMPAT_DOC, SKILL_DIR]) {
    assert(fs.existsSync(p), `Missing required path: ${p}`);
  }

  console.log("2. Validating SKILL.md Agensi frontmatter...");
  const skillMdPath = path.join(SKILL_DIR, "SKILL.md");
  const skillMd = fs.readFileSync(skillMdPath, "utf8");
  const fm = parseFrontmatter(skillMd);
  const name = String(fm.name || "");
  const description = String(fm.description || "");
  assert.strictEqual(name, path.basename(SKILL_DIR), "Frontmatter name must match folder name");
  assert(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name) && name.length <= 64, "Invalid skill name format");
  assert(description.length > 20 && description.length <= 1024, "Invalid description length");

  console.log("3. Validating internal markdown references & JSON templates...");
  const allSkillFiles = walkFiles(SKILL_DIR);
  for (const file of allSkillFiles) {
    const rel = path.relative(SKILL_DIR, file).replace(/\\/g, "/");
    if (file.endsWith(".md")) {
      const content = fs.readFileSync(file, "utf8");
      const links = extractMarkdownLinks(content);
      for (const link of links) {
        const resolved = path.resolve(path.dirname(file), link);
        assert(fs.existsSync(resolved), `Broken reference in ${rel}: ${link}`);
      }
    } else if (file.endsWith(".json")) {
      JSON.parse(fs.readFileSync(file, "utf8"));
    } else {
      throw new Error(`Unexpected non-text/binary file inside skill folder: ${rel}`);
    }
  }

  console.log("4. Scanning skill folder for secrets, env files, or disallowed artifacts...");
  const forbiddenNames = /^\.env|^package(-lock)?\.json$|^node_modules$|render-worker|next\.config/i;
  const secretValuePattern = /(sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,}|whsec_[A-Za-z0-9]{10,}|stripe|credit_balance|plan_tier)/i;
  for (const file of allSkillFiles) {
    const base = path.basename(file);
    assert(!forbiddenNames.test(base), `Forbidden artifact in skill: ${file}`);
    const txt = fs.readFileSync(file, "utf8");
    const badMatch = txt.match(secretValuePattern);
    assert(!badMatch, `Disallowed secret/SaaS billing token matched in ${file}: ${badMatch?.[0]}`);
  }

  console.log("5. Verifying capability grounding, tool table & unsupported feature disclosures...");
  const readme = fs.readFileSync(path.join(SKILL_DIR, "README.md"), "utf8");
  const providersDoc = fs.readFileSync(
    path.join(SKILL_DIR, "references", "provider-capabilities.md"),
    "utf8"
  );
  for (const toolCat of ["Image", "Video", "Voice", "Music", "Web", "Browser", "Video Assembly"]) {
    assert(providersDoc.includes(toolCat), `Missing tool category in provider-capabilities.md: ${toolCat}`);
  }
  assert(
    skillMd.includes("no final MP4 video was rendered") || skillMd.includes("No rendered"),
    "SKILL.md must explicitly prohibit falsely claiming MP4 completion"
  );
  assert(
    readme.includes("Not") || readme.includes("excluded") || readme.includes("Excluded"),
    "README.md must disclose excluded/non-native capabilities"
  );

  console.log("6. Validating GitHub & Website worked example outputs against LaunchForge Zod schemas & rubric...");
  for (const exName of ["github-product-example.md", "website-product-example.md"]) {
    const exPath = path.join(SKILL_DIR, "examples", exName);
    const md = fs.readFileSync(exPath, "utf8");
    const blocks = extractJsonBlocks(md);
    assert.strictEqual(blocks.length, 4, `${exName} must contain 4 JSON blocks`);

    const report = ProductIntelligenceReportSchema.parse(blocks[0]);
    const sbBlock = blocks[1] as {
      autoSelection: {
        recommendedConceptKey: string;
        visualStyle: string;
        aspectRatio: string;
        durationSec: number;
      };
      concept: unknown;
      title: string;
      scenes: unknown[];
    };
    VisualStyleSchema.parse(sbBlock.autoSelection.visualStyle);
    const concept = CreativeConceptSchema.parse(sbBlock.concept);
    const storyboard = StoryboardOutputSchema.parse({
      title: sbBlock.title,
      scenes: sbBlock.scenes,
    });
    const durSum = storyboard.scenes.reduce((a, s) => a + s.durationSec, 0);
    assert.strictEqual(Math.round(durSum), sbBlock.autoSelection.durationSec, `${exName} duration sum mismatch`);

    const exampleQuality = CreativeQualityReportSchema.parse(blocks[2]);
    const copy = CampaignCopyOutputSchema.parse(blocks[3]);
    assert(copy.productHuntTagline.length <= 60, `${exName} PH tagline > 60 chars`);

    const engineQuality = await evaluateCreativeQuality({
      report,
      scenes: storyboard.scenes,
      concept,
      visualStyle: sbBlock.autoSelection.visualStyle,
    });
    assert.strictEqual(engineQuality.overallScore, exampleQuality.overallScore, `${exName} overallScore differs from engine rubric`);
    assert.strictEqual(engineQuality.verdict, "launch-ready", `${exName} did not achieve launch-ready verdict`);
    assert.strictEqual(md.includes("No rendered") || md.includes("no rendered MP4"), true, `${exName} missing honest MP4 disclosure`);
  }

  console.log("7. Verifying ZIP archive structure & portability...");
  assert(fs.existsSync(ZIP_PATH), `ZIP archive not found at ${ZIP_PATH}`);
  const zipListing = execFileSync(
    "powershell",
    [
      "-NoProfile",
      "-Command",
      `Add-Type -AssemblyName System.IO.Compression.FileSystem; $z = [System.IO.Compression.ZipFile]::OpenRead('${ZIP_PATH.replace(/'/g, "''")}'); $z.Entries | ForEach-Object { $_.FullName }; $z.Dispose()`,
    ],
    { encoding: "utf8" }
  )
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  assert(zipListing.length > 0, "ZIP archive is empty");
  assert(
    zipListing.every((entry) => entry.startsWith("launchforge-ai-skill/") || entry.startsWith("launchforge-ai-skill\\")),
    `All ZIP entries must live inside launchforge-ai-skill/: ${zipListing.join(", ")}`
  );
  assert(
    zipListing.some((entry) => entry.replace(/\\/g, "/") === "launchforge-ai-skill/SKILL.md"),
    "ZIP archive missing launchforge-ai-skill/SKILL.md"
  );

  console.log("ALL_SKILL_CHECKS_PASSED:", {
    skillFiles: allSkillFiles.length,
    zipEntries: zipListing.length,
    zipPath: ZIP_PATH,
  });
}

run().catch((err) => {
  console.error("SKILL_VALIDATION_FAILED:", err);
  process.exit(1);
});
