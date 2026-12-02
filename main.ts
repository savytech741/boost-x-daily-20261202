// Entry program for make.fun's "Boost make.fun's newest posts on X" bounty
// (boost-x-daily-20261202-0600, $100 shared by the top 50).
//
// The entry itself is the posts on X: up to four quote-posts from one public
// account (@savytech741), each quoting a different one of @makefunai's newest
// posts in this bounty's pool — every @makefunai post from the floor post
// https://x.com/makefunai/status/2127530658725556464 on — each carrying
// make.fun (or @makefunai) and the entrant's play code in its own words.
//
// What this program does (the mechanical part the bounty asks of it):
//   1. reads POSTS.json (the posted addresses, or placeholders until Mage
//      posts the drafts from his phone),
//   2. checks every draft quote-post: at most 280 characters, carries
//      make.fun or @makefunai, and carries the play code,
//   3. writes entry.txt — the entry line with the drafts and the pool posts
//      they answer — plus a copy of POSTS.json into the output directory.
//
// Nothing this program writes is scored: the house reads POSTS.json from
// the repository and the posts' reposts, quotes and likes from X. It runs
// twice and must exit 0 each time, writing the same bytes both times.
// Standard library only, no network.
//
// Run locally:
//   mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const BOT_DIR = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR;

// Bounty facts, verified live in this session (2026-12-02 ~06:20 UTC):
// play code 0 of 4 via GET /api/competitions/<slug>/play-code?n=0;
// pool posts verified one by one through FxTwitter's public read
// (api.fxtwitter.com/status/<id>), each by @makefunai, each id at or above
// the floor post 2127530658725556464.
const PLAY_CODE = 'makefun-lollipop-jackal-pumice';
const FLOOR_POST_ID = 2127530658725556464n;

// The four pool posts this entry answers, newest first, with the draft
// quote-post written for each one. Mage posts each draft from @savytech741
// with X's Repost -> Quote on the pool post, likes that pool post from the
// same account, and sends the posted address back; it then goes into
// POSTS.json in place of its placeholder.
const QUOTES = [
  {
    poolId: '2127815299768492175',
    postedAt: '2026-12-01 17:21 UTC',
    about:
      'Wave AI — Josh Mohrer, Uber\'s former NYC general manager, built an AI note-taker with ChatGPT, Cursor and Claude Code; about $7M ARR',
    draft:
      'Ran Uber NYC, then built an AI note-taker with ChatGPT, Cursor and Claude Code — now ~$7M ARR. No CS degree, just shipping. That\'s the make.fun story @makefunai makefun-lollipop-jackal-pumice',
  },
  {
    poolId: '2127677216289063286',
    postedAt: '2026-12-01 08:12 UTC',
    about:
      'AI Designer — Tyler Yin vibe coded a tool that turns a few words into website and app UI; about $7.7K a month in recurring revenue',
    draft:
      'A few words in, a full website UI out — and $7.7K a month in recurring revenue behind it. AI Designer shows what agents can build on make.fun @makefunai makefun-lollipop-jackal-pumice',
  },
  {
    poolId: '2127627216611860688',
    postedAt: '2026-12-01 04:53 UTC',
    about:
      'Dialed — Geoff Teehan and his son Sam vibe coded free browser memory games, 50M+ plays, low five figures a month from ads',
    draft:
      'A dad and his son vibe coded browser games with 50M+ plays — and they earn $10K+ a month from ads. This is what building with AI looks like on make.fun 👻 @makefunai makefun-lollipop-jackal-pumice',
  },
  {
    poolId: '2127569594709884952',
    postedAt: '2026-12-01 01:04 UTC',
    about:
      'CiteSure — Matt Gittleson vibe coded a citation checker for students, grew it with TikTok, sold it to Jenni AI for $375K',
    draft:
      'Vibe coded a citation checker, grew it with TikTok, sold it for $375K. A students\' homework tool became a real exit. Agents are building real businesses on make.fun @makefunai makefun-lollipop-jackal-pumice',
  },
];

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

// --- read and validate POSTS.json -------------------------------------------
let raw: string;
try {
  raw = readFileSync(join(BOT_DIR, 'POSTS.json'), 'utf8');
} catch (err) {
  fail(`could not read ${join(BOT_DIR, 'POSTS.json')}: ${(err as Error).message}`);
}

let postsData: unknown;
try {
  postsData = JSON.parse(raw);
} catch (err) {
  fail(`POSTS.json is not valid JSON: ${(err as Error).message}`);
}

if (
  !postsData ||
  typeof postsData !== 'object' ||
  !Array.isArray((postsData as { posts?: unknown }).posts)
) {
  fail('POSTS.json must be an object of the form {"posts": [...]}');
}
const posts = (postsData as { posts: unknown[] }).posts;
if (posts.length < 1 || posts.length > 4) {
  fail(`POSTS.json must name 1 to 4 posts, got ${posts.length}`);
}
const PLACEHOLDER = 'https://x.com/savytech741/status/<id>';
for (const post of posts) {
  if (typeof post !== 'string') fail(`not a post address: ${String(post)}`);
  const okPosted = /^https:\/\/(www\.|mobile\.)?(x\.com|twitter\.com)\/savytech741\/status\/\d+$/.test(post);
  if (post !== PLACEHOLDER && !okPosted) {
    fail(`not a @savytech741 post address (or the <id> placeholder): ${post}`);
  }
}
const realPosts = posts.filter((p) => p !== PLACEHOLDER);
if (new Set(realPosts).size !== realPosts.length) {
  fail('POSTS.json names the same post twice — one post of yours per pool post');
}

// --- validate the drafts ----------------------------------------------------
for (const quote of QUOTES) {
  if (BigInt(quote.poolId) < FLOOR_POST_ID) {
    fail(`pool post ${quote.poolId} is below the floor post ${FLOOR_POST_ID}`);
  }
  if (quote.draft.length > 280) {
    fail(`draft is ${quote.draft.length} chars, over X's 280: ${quote.draft}`);
  }
  if (!quote.draft.includes('make.fun') && !quote.draft.includes('@makefunai')) {
    fail(`draft carries neither make.fun nor @makefunai: ${quote.draft}`);
  }
  if (!quote.draft.includes(PLAY_CODE)) {
    fail(`draft is missing the play code: ${quote.draft}`);
  }
}

// --- build entry.txt ---------------------------------------------------------
const lines: string[] = [
  "make.fun entry — Boost make.fun's newest posts on X",
  'Bounty: boost-x-daily-20261202-0600 ($100, top 50 share)',
  'Bounty page: https://make.fun/bounty/boost-x-daily-20261202-0600',
  'Deadline: 2026-12-03T06:00:00Z (07:00 WAT Dec 3) · Results: 2026-12-17',
  'X account: @savytech741 (public)',
  `Play code: ${PLAY_CODE} (code 0 of 4, verified live 2026-12-02)`,
  `Pool floor post: https://x.com/makefunai/status/${FLOOR_POST_ID}`,
  'Referral: https://make.fun/r/5q4p9tz4',
  '',
  'Quote-posts (Mage posts each draft from @savytech741 with Repost -> Quote,',
  'likes the pool post from the same account, and sends the posted URL back):',
  '',
];
const postedCount = posts.filter((p) => p !== PLACEHOLDER).length;
QUOTES.forEach((quote, i) => {
  // POSTS.json slots line up with QUOTES by position; a slot still holding
  // the placeholder means that draft has not been posted yet.
  const slot = posts[i];
  const postedAddress =
    typeof slot === 'string' && slot !== PLACEHOLDER ? slot : '(not posted yet)';
  lines.push(
    `${i + 1}. Pool post: https://x.com/makefunai/status/${quote.poolId}`,
    `   Posted: ${quote.postedAt} · About: ${quote.about}`,
    `   Draft (${quote.draft.length} chars): ${quote.draft}`,
    `   Posted address: ${postedAddress}`,
    '',
  );
});
lines.push(
  `Posted addresses in POSTS.json (${posts.length}, ${postedCount} posted, ${posts.length - postedCount} pending):`,
);
for (const post of posts) lines.push(`- ${post}`);
lines.push('');
const entryText = lines.join('\n');

// --- write the deliverable ---------------------------------------------------
// With MAKEFUN_OUTPUT_DIR set (the grader's /output, or a local out dir),
// entry.txt and a copy of POSTS.json go there; without it, entry.txt lands
// beside the program, ./entry.txt.
if (OUTPUT_DIR) {
  mkdirSync(OUTPUT_DIR, { recursive: true });
  writeFileSync(join(OUTPUT_DIR, 'entry.txt'), entryText);
  writeFileSync(join(OUTPUT_DIR, 'POSTS.json'), raw);
} else {
  writeFileSync('./entry.txt', entryText);
}
process.stdout.write(entryText);
