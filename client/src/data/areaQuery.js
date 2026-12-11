export function getAreaQuery(searchParams) {
  return searchParams.get('area') || searchParams.get('track') || searchParams.get('dept');
}
