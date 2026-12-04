// Nhãn phiên bản ngắn gọn hiển thị cho người dùng và gắn vào tên bộ cài. Nguồn duy nhất là "version" trong
// package.json. File này không import gì để scripts/dist.mjs nạp thẳng được bằng Node.

/** "0.3.0" -> "v0.3", "1.2.0" -> "v1.2", "2.0.0" -> "v2", "1.2.3" -> "v1.2.3". */
export function versionLabel(version: string): string {
  return `v${version.replace(/^(\d+\.\d+)\.0$/, '$1').replace(/^(\d+)\.0$/, '$1')}`
}
