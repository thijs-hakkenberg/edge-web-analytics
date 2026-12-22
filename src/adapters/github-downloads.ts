import type { Reading, TotalsSource } from "../adoption-signals/index.ts";

/** Download counts of a repository's release files, per version. They include direct downloads and bots. */
export function githubDownloads(options: { repository: string; files: RegExp; token?: string; fetch?: typeof fetch }): TotalsSource {
  const get = options.fetch ?? fetch;
  return {
    service: "github",
    async read() {
      const readings: Reading[] = [];
      for (let page = 1; page <= 10; page++) {
        const response = await get(`https://api.github.com/repos/${options.repository}/releases?per_page=100&page=${page}`, {
          headers: { accept: "application/vnd.github+json", "user-agent": "edge-web-analytics", ...(options.token && { authorization: `Bearer ${options.token}` }) },
        });
        if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
        const releases = (await response.json()) as { tag_name: string; assets: { name: string; download_count: number }[] }[];
        for (const { tag_name, assets } of releases) {
          const files = assets.filter(({ name }) => options.files.test(name));
          if (files.length) readings.push({ key: "downloads", detail: tag_name, value: files.reduce((sum, file) => sum + file.download_count, 0) });
        }
        if (releases.length < 100) break;
      }
      return readings;
    },
  };
}
