import type { AIAnalysisResult, Difficulty, LeetCodeProblemLookup } from '../types/dsa';

const KNOWN_PROBLEMS: Record<number, Omit<LeetCodeProblemLookup, 'leetcode_no' | 'leetcode_url'>> = {
  1: { title: 'Two Sum', title_slug: 'two-sum', difficulty: 'Easy' },
  2: { title: 'Add Two Numbers', title_slug: 'add-two-numbers', difficulty: 'Medium' },
  3: { title: 'Longest Substring Without Repeating Characters', title_slug: 'longest-substring-without-repeating-characters', difficulty: 'Medium' },
  11: { title: 'Container With Most Water', title_slug: 'container-with-most-water', difficulty: 'Medium' },
  15: { title: '3Sum', title_slug: '3sum', difficulty: 'Medium' },
  20: { title: 'Valid Parentheses', title_slug: 'valid-parentheses', difficulty: 'Easy' },
  21: { title: 'Merge Two Sorted Lists', title_slug: 'merge-two-sorted-lists', difficulty: 'Easy' },
  33: { title: 'Search in Rotated Sorted Array', title_slug: 'search-in-rotated-sorted-array', difficulty: 'Medium' },
  42: { title: 'Trapping Rain Water', title_slug: 'trapping-rain-water', difficulty: 'Hard' },
  49: { title: 'Group Anagrams', title_slug: 'group-anagrams', difficulty: 'Medium' },
  53: { title: 'Maximum Subarray', title_slug: 'maximum-subarray', difficulty: 'Medium' },
  56: { title: 'Merge Intervals', title_slug: 'merge-intervals', difficulty: 'Medium' },
  70: { title: 'Climbing Stairs', title_slug: 'climbing-stairs', difficulty: 'Easy' },
  76: { title: 'Minimum Window Substring', title_slug: 'minimum-window-substring', difficulty: 'Hard' },
  102: { title: 'Binary Tree Level Order Traversal', title_slug: 'binary-tree-level-order-traversal', difficulty: 'Medium' },
  121: { title: 'Best Time to Buy and Sell Stock', title_slug: 'best-time-to-buy-and-sell-stock', difficulty: 'Easy' },
  128: { title: 'Longest Consecutive Sequence', title_slug: 'longest-consecutive-sequence', difficulty: 'Medium' },
  141: { title: 'Linked List Cycle', title_slug: 'linked-list-cycle', difficulty: 'Easy' },
  146: { title: 'LRU Cache', title_slug: 'lru-cache', difficulty: 'Medium' },
  198: { title: 'House Robber', title_slug: 'house-robber', difficulty: 'Medium' },
  200: { title: 'Number of Islands', title_slug: 'number-of-islands', difficulty: 'Medium' },
  206: { title: 'Reverse Linked List', title_slug: 'reverse-linked-list', difficulty: 'Easy' },
  207: { title: 'Course Schedule', title_slug: 'course-schedule', difficulty: 'Medium' },
  217: { title: 'Contains Duplicate', title_slug: 'contains-duplicate', difficulty: 'Easy' },
  226: { title: 'Invert Binary Tree', title_slug: 'invert-binary-tree', difficulty: 'Easy' },
  236: { title: 'Lowest Common Ancestor of a Binary Tree', title_slug: 'lowest-common-ancestor-of-a-binary-tree', difficulty: 'Medium' },
  238: { title: 'Product of Array Except Self', title_slug: 'product-of-array-except-self', difficulty: 'Medium' },
  295: { title: 'Find Median from Data Stream', title_slug: 'find-median-from-data-stream', difficulty: 'Hard' },
  300: { title: 'Longest Increasing Subsequence', title_slug: 'longest-increasing-subsequence', difficulty: 'Medium' },
  322: { title: 'Coin Change', title_slug: 'coin-change', difficulty: 'Medium' },
  347: { title: 'Top K Frequent Elements', title_slug: 'top-k-frequent-elements', difficulty: 'Medium' },
  560: { title: 'Subarray Sum Equals K', title_slug: 'subarray-sum-equals-k', difficulty: 'Medium' },
};

export function lookupDemoProblem(questionNo: number): LeetCodeProblemLookup | null {
  const hit = KNOWN_PROBLEMS[questionNo];
  if (!hit) return null;
  return {
    leetcode_no: questionNo,
    title: hit.title,
    title_slug: hit.title_slug,
    difficulty: hit.difficulty,
    leetcode_url: `https://leetcode.com/problems/${hit.title_slug}/`,
  };
}

function slugToTitle(slug: string): string {
  return slug
    .split('-')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function titleToSlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

export function analyzeSheetLocally(content: string): AIAnalysisResult {
  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const questions: Array<{
    leetcode_no: number;
    title: string;
    title_slug: string;
    difficulty: Difficulty;
  }> = [];

  for (const line of lines) {
    if (/^(topic|pattern|problem|title|#|no|url)/i.test(line) && line.includes(',')) {
      continue;
    }

    const urlMatch = line.match(/leetcode\.com\/problems\/([a-z0-9-]+)/i);
    const numMatch = line.match(/\b(\d{1,4})\b/);
    const diffMatch = line.match(/\b(Easy|Medium|Hard)\b/i);

    let leetcode_no = numMatch ? Number(numMatch[1]) : 0;
    let title_slug = urlMatch ? urlMatch[1].toLowerCase() : '';
    let title = '';
    let difficulty: Difficulty = diffMatch
      ? ((diffMatch[1].charAt(0).toUpperCase() + diffMatch[1].slice(1).toLowerCase()) as Difficulty)
      : 'Medium';

    if (leetcode_no && KNOWN_PROBLEMS[leetcode_no]) {
      const known = KNOWN_PROBLEMS[leetcode_no];
      title = known.title;
      title_slug = known.title_slug;
      difficulty = known.difficulty;
    } else if (title_slug) {
      title = slugToTitle(title_slug);
      const foundEntry = Object.entries(KNOWN_PROBLEMS).find(([, v]) => v.title_slug === title_slug);
      if (foundEntry) {
        leetcode_no = Number(foundEntry[0]);
        title = foundEntry[1].title;
        difficulty = foundEntry[1].difficulty;
      }
    } else {
      const parts = line.split(',').map((p) => p.trim()).filter(Boolean);
      const candidate = parts.find((p) => !/^\d+$/.test(p) && !/^(Easy|Medium|Hard)$/i.test(p)) || line;
      title = candidate.replace(/^[-*\d.)\s]+/, '').trim();
      title_slug = titleToSlug(title) || 'custom-problem';
    }

    if (title) {
      questions.push({
        leetcode_no: leetcode_no || Math.floor(100 + Math.random() * 800),
        title,
        title_slug,
        difficulty,
      });
    }
  }

  const finalQuestions =
    questions.length > 0
      ? questions
      : [
          { leetcode_no: 217, title: 'Contains Duplicate', title_slug: 'contains-duplicate', difficulty: 'Easy' as Difficulty },
          { leetcode_no: 238, title: 'Product of Array Except Self', title_slug: 'product-of-array-except-self', difficulty: 'Medium' as Difficulty },
          { leetcode_no: 42, title: 'Trapping Rain Water', title_slug: 'trapping-rain-water', difficulty: 'Hard' as Difficulty },
        ];

  return {
    topics: [
      {
        name: 'Imported DSA Sheet',
        selected: true,
        patterns: [
          {
            name: 'Core Patterns',
            selected: true,
            sub_patterns: [
              {
                name: 'Extracted Problems',
                selected: true,
                questions: finalQuestions.map((q) => ({ ...q, selected: true })),
              },
            ],
          },
        ],
      },
    ],
  };
}
