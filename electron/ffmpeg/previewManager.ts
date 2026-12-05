import { spawn, type ChildProcess, type SpawnOptions } from 'node:child_process';
import path from 'node:path';

export const MAX_CONCURRENT_FFPLAY_PREVIEWS = 2;

export type PreviewSpawnFn = (
  command: string,
  args: readonly string[],
  options: SpawnOptions
) => ChildProcess;

export interface PreviewLaunchResult {
  launched: boolean;
  pid?: number;
  error?: string;
  activeCount: number;
  limit: number;
}

function hasChildExited(child: ChildProcess): boolean {
  return child.exitCode !== null || child.signalCode !== null;
}

/**
 * Tracks active FFplay preview processes, enforces a concurrency limit,
 * cleans up on exit/error, and terminates all active previews on app quit.
 */
export class PreviewProcessManager {
  private readonly activeProcesses = new Set<ChildProcess>();
  private readonly maxConcurrent: number;
  private readonly spawnFn: PreviewSpawnFn;

  constructor(options?: { maxConcurrent?: number; spawnFn?: PreviewSpawnFn }) {
    this.maxConcurrent = options?.maxConcurrent ?? MAX_CONCURRENT_FFPLAY_PREVIEWS;
    this.spawnFn = options?.spawnFn ?? spawn;
  }

  getActiveCount(): number {
    return this.activeProcesses.size;
  }

  getLimit(): number {
    return this.maxConcurrent;
  }

  async launch(ffplayPath: string, inputPath: string): Promise<PreviewLaunchResult> {
    if (this.activeProcesses.size >= this.maxConcurrent) {
      return {
        launched: false,
        error: `Preview limit reached (max ${this.maxConcurrent} concurrent FFplay windows). Close an existing preview first.`,
        activeCount: this.activeProcesses.size,
        limit: this.maxConcurrent,
      };
    }

    const args = [
      '-autoexit',
      '-window_title',
      `MediaForge Preview - ${path.basename(inputPath)}`,
      inputPath,
    ];

    return new Promise<PreviewLaunchResult>((resolve) => {
      let settled = false;
      const child = this.spawnFn(ffplayPath, args, {
        detached: false,
        stdio: 'ignore',
        windowsHide: false,
      });

      this.activeProcesses.add(child);

      const cleanup = (): void => {
        this.activeProcesses.delete(child);
      };

      child.once('exit', cleanup);
      child.once('close', cleanup);
      child.once('error', (err) => {
        cleanup();
        if (!settled) {
          settled = true;
          resolve({
            launched: false,
            error: err.message,
            activeCount: this.activeProcesses.size,
            limit: this.maxConcurrent,
          });
        }
      });

      setImmediate(() => {
        if (!settled) {
          settled = true;
          resolve({
            launched: true,
            pid: child.pid,
            activeCount: this.activeProcesses.size,
            limit: this.maxConcurrent,
          });
        }
      });
    });
  }

  /**
   * Terminates all tracked FFplay preview processes cleanly on app quit.
   */
  async shutdownAll(timeoutMs = 1000): Promise<void> {
    const children = [...this.activeProcesses];
    if (children.length === 0) return;

    await Promise.all(
      children.map(
        (child) =>
          new Promise<void>((resolve) => {
            let done = false;
            let fallback: ReturnType<typeof setTimeout> | undefined;

            const finish = (): void => {
              if (done) return;
              done = true;
              if (fallback) {
                clearTimeout(fallback);
              }
              this.activeProcesses.delete(child);
              resolve();
            };

            if (hasChildExited(child)) {
              finish();
              return;
            }

            child.once('close', finish);
            child.once('exit', finish);

            try {
              child.kill('SIGTERM');
            } catch {
              finish();
              return;
            }

            fallback = setTimeout(() => {
              try {
                if (!done && !hasChildExited(child)) {
                  child.kill('SIGKILL');
                }
              } catch {
                // Ignore kill error if process already exited
              }
              finish();
            }, timeoutMs);
            fallback.unref();
          })
      )
    );
  }
}
