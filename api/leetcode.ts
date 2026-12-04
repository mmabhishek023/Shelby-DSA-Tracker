interface VercelRequest {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
  body?: { questionNo?: number | string };
}

interface VercelResponse {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => {
    json: (body: unknown) => void;
    end: () => void;
  };
}

interface LeetCodeGraphQLNode {
  frontendQuestionId: string;
  title: string;
  titleSlug: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
}

interface LeetCodeAllPair {
  stat?: {
    frontend_question_id?: number;
    question__title?: string;
    question__title_slug?: string;
  };
  difficulty?: {
    level?: number;
  };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  const rawNo =
    req.method === 'POST'
      ? req.body?.questionNo
      : Array.isArray(req.query?.no)
        ? req.query?.no[0]
        : req.query?.no;

  const num = Number(rawNo);
  if (!Number.isInteger(num) || num <= 0) {
    res.status(400).json({ error: 'Invalid question number. Provide ?no=42 or { questionNo: 42 }.' });
    return;
  }

  // 1. Try LeetCode GraphQL
  try {
    const query = `
      query problemsetQuestionList($categorySlug: String, $limit: Int, $skip: Int, $filters: QuestionListFilterInput) {
        problemsetQuestionList: questionList(
          categorySlug: $categorySlug
          limit: $limit
          skip: $skip
          filters: $filters
        ) {
          questions: data {
            frontendQuestionId: questionFrontendId
            title
            titleSlug
            difficulty
          }
        }
      }
    `;

    const gqlRes = await fetch('https://leetcode.com/graphql', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://leetcode.com',
        Referer: 'https://leetcode.com/problemset/',
        'User-Agent': 'Mozilla/5.0 (compatible; ShelbyDSATracker/1.0)',
      },
      body: JSON.stringify({
        query,
        variables: {
          categorySlug: '',
          skip: 0,
          limit: 20,
          filters: { searchKeywords: String(num) },
        },
      }),
    });

    if (gqlRes.ok) {
      const payload = (await gqlRes.json()) as {
        data?: { problemsetQuestionList?: { questions?: LeetCodeGraphQLNode[] } };
      };
      const list = payload?.data?.problemsetQuestionList?.questions ?? [];
      const match = list.find((q) => String(q.frontendQuestionId) === String(num));
      if (match) {
        res.status(200).json({
          leetcode_no: num,
          title: match.title,
          title_slug: match.titleSlug,
          difficulty: match.difficulty,
          leetcode_url: `https://leetcode.com/problems/${match.titleSlug}/`,
        });
        return;
      }
    }
  } catch {
    // Fall through to /api/problems/all/
  }

  // 2. Fallback to LeetCode /api/problems/all/
  try {
    const allRes = await fetch('https://leetcode.com/api/problems/all/', {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; ShelbyDSATracker/1.0)',
      },
    });
    if (allRes.ok) {
      const allData = (await allRes.json()) as { stat_status_pairs?: LeetCodeAllPair[] };
      const hit = (allData.stat_status_pairs ?? []).find(
        (item) => item.stat?.frontend_question_id === num,
      );
      if (hit?.stat?.question__title && hit.stat.question__title_slug) {
        const lvl = hit.difficulty?.level;
        const difficulty = lvl === 1 ? 'Easy' : lvl === 3 ? 'Hard' : 'Medium';
        res.status(200).json({
          leetcode_no: num,
          title: hit.stat.question__title,
          title_slug: hit.stat.question__title_slug,
          difficulty,
          leetcode_url: `https://leetcode.com/problems/${hit.stat.question__title_slug}/`,
        });
        return;
      }
    }
  } catch {
    // Fall through to 404
  }

  res.status(404).json({ error: `LeetCode problem #${num} was not found.` });
}
