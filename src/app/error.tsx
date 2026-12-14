"use client";

import { ErrorPanel } from "@/components/app/error-panel";

export default function RootError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="px-4 py-16">
      <ErrorPanel digest={error.digest} onRetry={reset} />
    </div>
  );
}
