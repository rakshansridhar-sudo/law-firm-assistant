import type { LogEntry, TaskId } from "@/lib/types";

/** The review log for one task, newest first, with the time of each action. */
export default function ReviewLog({ log, task }: { log: LogEntry[]; task: TaskId }) {
  const entries = log.filter((e) => e.task === task).reverse();
  return (
    <div className="logbox">
      <h3>Review log</h3>
      {entries.length === 0 ? (
        <p className="muted small">No actions yet.</p>
      ) : (
        <ol className="log-list">
          {entries.map((e, i) => (
            <li key={`${e.at}-${i}`}>
              <time dateTime={e.at}>
                {new Date(e.at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", second: "2-digit" })}
              </time>{" "}
              {e.action}
              {e.item && <>: {e.item}</>}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
