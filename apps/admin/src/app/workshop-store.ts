import "server-only";
import type { Production, Resource } from "@starivaprint/orders";
import {
  loadOrders,
  loadResources,
  saveProduction,
  saveResource,
} from "@starivaprint/orders/store";

export async function readWorkshop() {
  const [orders, inventory] = await Promise.all([
    loadOrders(),
    loadResources(),
  ]);
  return { ...orders, inventory };
}

export function updateResource(version: number, entry: Resource) {
  return saveResource(version, entry);
}

export function updateWorkshop(
  id: string,
  version: number,
  record: Production,
) {
  return saveProduction(id, version, record);
}
