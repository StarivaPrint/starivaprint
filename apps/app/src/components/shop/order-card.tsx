import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@starivaprint/ui";
import { ArrowUpRight, Clock3 } from "lucide-react";
import Link from "next/link";
import { OrderProgress } from "./order-progress";
import {
  type AccountOrder,
  formatDate,
  money,
  orderSummary,
  orderTitle,
  paymentLabel,
  stageBadgeVariant,
} from "./order-utils";

export function OrderCard({ order }: { order: AccountOrder }) {
  const payment = paymentLabel(order.payment);
  return (
    <Card className="group overflow-hidden transition-all hover:-translate-y-0.5 hover:shadow-md">
      <Link href={`/orders/${order.id}`} className="grid gap-0">
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span>№ {order.id.slice(0, 8)}</span>
              <span aria-hidden="true">·</span>
              <span>{formatDate(order.created)}</span>
            </div>
            <CardTitle className="truncate text-lg">
              {orderTitle(order)}
            </CardTitle>
            <p className="mt-2 line-clamp-1 text-sm text-muted-foreground">
              {orderSummary(order)}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Badge variant={stageBadgeVariant(order.stage)}>
              {order.stage}
            </Badge>
            <ArrowUpRight
              className="text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              size={18}
              aria-hidden="true"
            />
          </div>
        </CardHeader>
        <CardContent className="grid gap-4 pt-0">
          <OrderProgress stage={order.stage} compact />
          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-sm">
            <div className="flex flex-wrap items-center gap-3 text-muted-foreground">
              {order.due && order.stage !== "Выдана" && (
                <span className="inline-flex items-center gap-1.5">
                  <Clock3 size={14} aria-hidden="true" />
                  до {formatDate(order.due, "UTC")}
                </span>
              )}
              {payment && <span>{payment}</span>}
            </div>
            {order.total !== undefined && (
              <strong className="text-base">{money(order.total)}</strong>
            )}
          </div>
        </CardContent>
      </Link>
    </Card>
  );
}
