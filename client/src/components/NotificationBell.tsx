import { useEffect, useRef } from "react";
import { Bell, BellRing } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { trpc } from "@/lib/trpc";
import { timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

export function NotificationBell({ dark = false }: { dark?: boolean }) {
  const utils = trpc.useUtils();
  const { data } = trpc.loans.notifications.useQuery(undefined, {
    refetchInterval: 20_000,
    refetchIntervalInBackground: false,
    staleTime: 5_000,
  });

  const markRead = trpc.loans.markNotificationsRead.useMutation({
    onSuccess: () => utils.loans.notifications.invalidate(),
  });

  const previousUnread = useRef<number | null>(null);
  useEffect(() => {
    if (!data) return;
    const latest = data.items[0];
    if (
      previousUnread.current !== null &&
      data.unread > previousUnread.current &&
      latest
    ) {
      toast(latest.title, { description: latest.body, duration: 6000 });
    }
    previousUnread.current = data.unread;
  }, [data]);

  const unread = data?.unread ?? 0;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={cn("relative rounded-full", dark ? "text-paper hover:bg-white/10" : "text-ink hover:bg-ink/5")}
          aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
        >
          {unread > 0 ? <BellRing className="h-[18px] w-[18px]" /> : <Bell className="h-[18px] w-[18px]" />}
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold text-white">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[340px] border-ink/15 p-0">
        <div className="flex items-center justify-between border-b border-ink/10 px-4 py-3">
          <p className="font-display text-sm font-semibold">Alerts</p>
          {unread > 0 && (
            <button
              type="button"
              onClick={() => markRead.mutate()}
              className="text-[11px] font-semibold uppercase tracking-[0.1em] text-brand hover:text-brand-deep"
            >
              Mark all read
            </button>
          )}
        </div>
        <ScrollArea className="max-h-[340px]">
          {data && data.items.length > 0 ? (
            <ul>
              {data.items.map((item) => (
                <li
                  key={item.id}
                  className={cn(
                    "border-b border-ink/[0.07] px-4 py-3 last:border-b-0",
                    !item.readAt && "bg-brand/[0.035]",
                  )}
                >
                  <div className="flex items-start gap-2">
                    {!item.readAt && <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />}
                    <div className={cn(!item.readAt ? "" : "pl-3.5")}>
                      <p className="text-[13px] font-semibold leading-snug text-ink">{item.title}</p>
                      <p className="mt-0.5 text-[12px] leading-relaxed text-muted-foreground">{item.body}</p>
                      <p className="mt-1 font-mono text-[9.5px] uppercase tracking-[0.1em] text-muted-foreground/80">
                        {timeAgo(item.createdAt)}
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">
              No alerts yet. We will tell you the moment something changes.
            </p>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}
