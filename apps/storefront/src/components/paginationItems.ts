/**
 * Page-number window for the BasePagination component: first and last page
 * always visible, a window around the current page, ellipses for the
 * gaps. Pure and unit-tested; the component only renders the result.
 */
export type PaginationItem = number | "ellipsis";

export function paginationItems(currentPage: number, totalPages: number): PaginationItem[] {
  if (totalPages <= 1) return totalPages === 1 ? [1] : [];
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }
  let windowStart = Math.max(2, Math.min(currentPage - 1, totalPages - 3));
  let windowEnd = Math.min(totalPages - 1, windowStart + 2);
  // Never hide a single page behind an ellipsis; just show it.
  if (windowStart === 3) windowStart = 2;
  if (windowEnd === totalPages - 2) windowEnd = totalPages - 1;
  const items: PaginationItem[] = [1];
  if (windowStart > 2) items.push("ellipsis");
  for (let page = windowStart; page <= windowEnd; page += 1) items.push(page);
  if (windowEnd < totalPages - 1) items.push("ellipsis");
  items.push(totalPages);
  return items;
}
