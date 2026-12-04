import type { DsaStoreData, Question } from '../types/dsa';

export function getQuestionsForTopic(data: DsaStoreData, topicId: string): Question[] {
  const patternIds = new Set(data.patterns.filter((p) => p.topic_id === topicId).map((p) => p.id));
  const subIds = new Set(
    data.subPatterns.filter((sp) => patternIds.has(sp.pattern_id)).map((sp) => sp.id),
  );
  return data.questions.filter(
    (q) =>
      q.topic_id === topicId ||
      (q.pattern_id !== null && patternIds.has(q.pattern_id)) ||
      (q.sub_pattern_id !== null && subIds.has(q.sub_pattern_id)),
  );
}

export function getQuestionsForPattern(data: DsaStoreData, patternId: string): Question[] {
  const subIds = new Set(
    data.subPatterns.filter((sp) => sp.pattern_id === patternId).map((sp) => sp.id),
  );
  return data.questions.filter(
    (q) => q.pattern_id === patternId || (q.sub_pattern_id !== null && subIds.has(q.sub_pattern_id)),
  );
}

export function getQuestionsForSubPattern(data: DsaStoreData, subPatternId: string): Question[] {
  return data.questions.filter((q) => q.sub_pattern_id === subPatternId);
}

export function getQuestionPath(
  data: DsaStoreData,
  q: Question,
): {
  topicId: string | null;
  patternId: string | null;
  subPatternId: string | null;
  topicName: string | null;
  patternName: string | null;
  subPatternName: string | null;
  label: string;
} {
  const sp = q.sub_pattern_id ? data.subPatterns.find((s) => s.id === q.sub_pattern_id) : undefined;
  const pat = sp
    ? data.patterns.find((p) => p.id === sp.pattern_id)
    : q.pattern_id
      ? data.patterns.find((p) => p.id === q.pattern_id)
      : undefined;
  const top = pat?.topic_id
    ? data.topics.find((t) => t.id === pat.topic_id)
    : q.topic_id
      ? data.topics.find((t) => t.id === q.topic_id)
      : undefined;

  const parts = [top?.name, pat?.name, sp?.name].filter(Boolean) as string[];
  return {
    topicId: top?.id ?? null,
    patternId: pat?.id ?? null,
    subPatternId: sp?.id ?? null,
    topicName: top?.name ?? null,
    patternName: pat?.name ?? null,
    subPatternName: sp?.name ?? null,
    label: parts.join(' / '),
  };
}
