import { db } from "@/lib/db";
import { syncFeed } from "@/lib/feeds/sync-feed";

export async function syncAllFeedsForChild(childId: string) {
  const feeds = await db.calendarFeed.findMany({
    where: {
      childId,
    },
    select: {
      id: true,
    },
  });

  return Promise.all(feeds.map((feed) => syncFeed(feed.id)));
}
