import { listSyncRuns, readCredentials } from "@starivaprint/products/store";
import { isStorageConfigured } from "@starivaprint/storage";
import { OzonPanel } from "./ozon-panel";

export async function Ozon() {
  const [credentials, runs] = await Promise.all([
    readCredentials().catch(() => null),
    listSyncRuns().catch(() => []),
  ]);
  return (
    <OzonPanel
      clientId={credentials?.clientId ?? ""}
      hasApiKey={Boolean(credentials?.apiKey)}
      storageReady={isStorageConfigured()}
      runs={runs.map((run) => ({
        id: run.id,
        status: run.status,
        stats: run.stats ?? null,
        error: run.error ?? null,
        createdAt: run.createdAt.toISOString(),
        finishedAt: run.finishedAt?.toISOString() ?? null,
      }))}
    />
  );
}
