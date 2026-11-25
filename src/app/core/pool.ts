/** Runs the tasks with at most `limit` in flight. Rejects on the first failure. */
export async function runPool<T>(tasks: (() => Promise<T>)[], limit: number, onDone?: (done: number) => void) {
  let next = 0;
  let done = 0;
  const worker = async () => {
    while (next < tasks.length) {
      const task = tasks[next++];
      await task();
      onDone?.(++done);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, tasks.length) }, worker));
}
