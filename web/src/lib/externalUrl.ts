export function getExternalUrl(value: string | null | undefined): string | undefined {
  const url = value?.trim();
  return url && /^https?:\/\//i.test(url) ? url : undefined;
}
