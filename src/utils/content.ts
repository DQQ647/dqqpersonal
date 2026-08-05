/** 将 Astro 内容集合的文件 ID 转成稳定、干净的公开 URL slug。 */
export function contentSlug(id: string) {
  return id.replace(/\.md$/, '');
}
