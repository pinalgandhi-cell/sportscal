type DashboardSnapshot = {
  eventCount: number;
  unclassifiedCount: number;
  incompleteCount: number;
  unresolvedConflictCount: number;
  transportGapCount: number;
  freeWeekendLabels: string[];
  nextEvents: Array<{
    childName: string;
    title: string;
    when: string;
    transportReady: boolean;
  }>;
};

export function DashboardSummary({
  snapshot,
}: {
  snapshot: DashboardSnapshot;
}) {
  const cards = [
    {
      label: "Visible events",
      value: snapshot.eventCount,
    },
    {
      label: "Need classification",
      value: snapshot.unclassifiedCount,
    },
    {
      label: "Incomplete",
      value: snapshot.incompleteCount,
    },
    {
      label: "Transport gaps",
      value: snapshot.transportGapCount,
    },
  ];

  return (
    <section className="grid gap-4 lg:grid-cols-[0.7fr_0.3fr]">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <article
            key={card.label}
            className="tint-panel p-5"
          >
            <p className="text-sm text-[var(--muted-foreground)]">{card.label}</p>
            <p className="mt-3 text-3xl font-semibold tracking-tight">{card.value}</p>
          </article>
        ))}
      </div>
      <article className="surface-panel p-5">
        <h2 className="text-base font-semibold">Free weekends this month</h2>
        <ul className="mt-4 space-y-2 text-sm text-[var(--muted-foreground)]">
          {snapshot.freeWeekendLabels.length === 0 ? (
            <li>No fully free weekends this month.</li>
          ) : (
            snapshot.freeWeekendLabels.map((label) => <li key={label}>{label}</li>)
          )}
        </ul>
      </article>
    </section>
  );
}
