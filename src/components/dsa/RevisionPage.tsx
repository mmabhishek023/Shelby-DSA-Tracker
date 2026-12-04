import { CalendarCheck2, Clock3, CircleCheck, ArrowRight } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { useDsa, findPath } from "./DsaProvider";
import { QuestionCard } from "./QuestionCard";
import { localDate } from "@/services/dsaService";
export function RevisionPage() {
  const { state, due } = useDsa();
  const today = localDate();
  const overdue = due.filter((q) => q.dueDate && q.dueDate < today);
  const todayQuestions = due.filter((q) => q.dueDate === today);
  return (
    <div className="revision-page">
      <div className="page-heading">
        <div>
          <h1 className="page-title">Today’s revisions</h1>
          <p className="page-subtitle">
            {todayQuestions.length} due today · {overdue.length} overdue
          </p>
        </div>
        <CalendarCheck2 className="text-warning" size={25} />
      </div>
      <div className="revision-banner">
        <p>{due.length ? `${due.length} pending revisions` : "No pending revisions"}</p>
        <span className="panel-count">{due.length} to revisit</span>
      </div>
      {[
        { label: "Overdue", questions: overdue, color: "text-destructive" },
        { label: "Due today", questions: todayQuestions, color: "text-warning" },
      ].map(
        (group) =>
          group.questions.length > 0 && (
            <section key={group.label}>
              <h2 className={`revision-group-title ${group.color}`}>
                <Clock3 />
                {group.label}
                <span className="font-mono">({group.questions.length})</span>
              </h2>
              <div className="question-list">
                {group.questions.map((q) => {
                  const path = findPath(state, q.subPatternId);
                  return (
                    <div key={q.id}>
                      <p className="path-label">
                        {path?.topic.name} / {path?.pattern.name} / {path?.subPattern.name}
                      </p>
                      <QuestionCard question={q} />
                    </div>
                  );
                })}
              </div>
            </section>
          ),
      )}
      {!due.length && (
        <div className="empty-state">
          <CircleCheck />
          <h3>Revision queue cleared</h3>
          <Button variant="outline" asChild className="mt-5">
            <Link to="/">
              Back to tracker
              <ArrowRight />
            </Link>
          </Button>
        </div>
      )}
    </div>
  );
}
