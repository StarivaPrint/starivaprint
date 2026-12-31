import { z } from "zod";

export const stages = [
  "Новая",
  "В работе",
  "Готова",
  "Выдана",
  "Отменена",
] as const;
const amount = z.number().nonnegative().max(10_000_000).multipleOf(0.01);

export const invoice = z.object({
  key: z.uuidv4(),
  created: z.iso.datetime(),
  shop: z.string(),
  returnUrl: z.url({ protocol: /^https$/ }),
  goods: amount.positive(),
  shipping: amount,
  status: z.enum(["creating", "pending", "succeeded", "canceled"]),
  paymentId: z.string().optional(),
  url: z.url({ protocol: /^https$/ }).optional(),
  test: z.boolean().optional(),
});
export type Invoice = z.infer<typeof invoice>;

export const production = z.object({
  invoice: invoice.optional(),
  due: z.iso.date().optional(),
  plannedMinutes: z.number().int().min(0).max(1_000_000).default(0),
  materialId: z.uuidv4().optional(),
  printerId: z.uuidv4().optional(),
  stage: z.enum(stages),
  received: amount,
  grams: z.number().int().min(0).max(1_000_000),
  perKg: amount.max(100_000),
  minutes: z.number().int().min(0).max(1_000_000),
  perHour: amount.max(100_000),
  other: amount,
});

export type Production = z.infer<typeof production>;

export const initial: Production = {
  plannedMinutes: 0,
  stage: "Новая",
  received: 0,
  grams: 0,
  perKg: 0,
  minutes: 0,
  perHour: 0,
  other: 0,
};

export function costParts(
  record: Pick<Production, "grams" | "perKg" | "minutes" | "perHour" | "other">,
) {
  const material = Math.round(
    (record.grams * Math.round(record.perKg * 100)) / 1000,
  );
  const printing = Math.round(
    (record.minutes * Math.round(record.perHour * 100)) / 60,
  );
  return { material, printing, other: Math.round(record.other * 100) };
}

export function finances(record: Production) {
  const { material, printing, other } = costParts(record);
  const costs = material + printing + other;
  const paid = Math.round(record.received * 100);
  return { paid, costs, balance: paid - costs };
}

export const rubles = (cents: number) =>
  `${(cents / 100).toLocaleString("ru-RU", { maximumFractionDigits: 2 })} ₽`;

export const printerStates = ["Свободен", "Печатает", "Обслуживание"] as const;

const resourceBase = z.object({
  id: z.uuidv4(),
  name: z.string().trim().min(1).max(80),
  rate: z.number().nonnegative().max(100_000).multipleOf(0.01),
});

export const resource = z.discriminatedUnion("kind", [
  resourceBase.extend({
    kind: z.literal("material"),
    color: z.string().regex(/^#[0-9a-f]{6}$/i),
    received: z.number().int().min(0).max(100_000_000),
    threshold: z.number().int().min(0).max(1_000_000),
  }),
  resourceBase.extend({
    kind: z.literal("printer"),
    state: z.enum(printerStates),
  }),
]);

export type Resource = z.infer<typeof resource>;

// Only the current production row of each order contributes to consumption.
export function resourceUsage(orders: { record: Production }[]) {
  const usage = new Map<string, number>();
  for (const { record } of orders) {
    const { materialId, printerId, grams, minutes } = record;
    if (materialId) usage.set(materialId, (usage.get(materialId) ?? 0) + grams);
    if (printerId) usage.set(printerId, (usage.get(printerId) ?? 0) + minutes);
  }
  return usage;
}

export const orderAttachment = z.object({
  fileName: z.string().trim().min(1).max(240),
  fileKey: z.string().trim().min(1).max(500),
  fileSize: z.number().int().positive().max(10_000_000),
  contentType: z.string().trim().max(160).optional(),
});

export const newOrderItem = z.object({
  title: z.string().min(1).max(240),
  details: z.string(),
  qty: z.number().int().positive(),
  subtotal: z.number().nonnegative(),
  previewFileKey: z.string().trim().min(1).max(500).optional(),
  payload: z.looseObject({}).optional(),
});

export const newOrder = z.object({
  name: z.string().min(1).max(100),
  contact: z.string().min(1).max(120),
  note: z.string().max(2000),
  delivery: z.string().max(80).optional(),
  pickupPoint: z.string().max(240).optional(),
  business: z
    .object({
      company: z.string().min(1).max(120),
      quantity: z.number().int().positive(),
      requestedDate: z.iso.date().optional(),
    })
    .optional(),
  attachment: orderAttachment.optional(),
  total: z.number().nonnegative().optional(),
  items: z.array(newOrderItem).max(200).optional(),
});

export type NewOrder = z.infer<typeof newOrder>;
export type NewOrderItem = z.infer<typeof newOrderItem>;

export type StoredOrder = Omit<
  z.infer<typeof newOrder>,
  "attachment" | "items"
> & {
  id: string;
  userId?: string;
  created: string;
  attachment?: string;
  attachmentFileKey?: string;
  attachmentFileSize?: number;
  attachmentContentType?: string;
  items?: (Omit<NewOrderItem, "payload"> & {
    payload?: Record<string, unknown>;
  })[];
  version: number;
  record: Production;
};
