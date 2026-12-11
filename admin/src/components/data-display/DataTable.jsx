import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { EmptyState, ErrorState, LoadingSkeleton } from '../feedback/Feedback.jsx';
import { Button, Card, Input } from '../ui/Primitives.jsx';

export function DataTable({
  columns,
  rows = [],
  rowKey = (row) => row._id || row.id,
  isLoading = false,
  isError = false,
  errorMessage,
  onRetry,
  emptyTitle = 'No records found',
  emptyDescription,
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Search…',
  filters = null,
  sort,
  order,
  onSortChange,
  pagination,
  onPageChange,
  renderActions,
}) {
  return (
    <div className="space-y-4">
      {(onSearchChange || filters) && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {onSearchChange && (
            <div className="relative w-full sm:max-w-xs">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
              <Input
                type="search"
                value={searchValue ?? ''}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="pl-9"
              />
            </div>
          )}
          {filters && <div className="flex flex-wrap items-center gap-2">{filters}</div>}
        </div>
      )}

      {isLoading ? (
        <Card><LoadingSkeleton lines={5} /></Card>
      ) : isError ? (
        <ErrorState message={errorMessage} onRetry={onRetry} />
      ) : rows.length === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-border bg-raised text-xs uppercase tracking-wide text-muted">
                <tr>
                  {columns.map(col => (
                    <th key={col.key} scope="col" className="px-4 py-3 font-semibold whitespace-nowrap">
                      {col.sortable && onSortChange ? (
                        <button
                          type="button"
                          onClick={() => onSortChange(col.key, sort === col.key && order === 'asc' ? 'desc' : 'asc')}
                          className="inline-flex items-center gap-1 hover:text-ink"
                        >
                          <span>{col.label}</span>
                          {sort === col.key && (order === 'asc' ? <ArrowUp size={13} /> : <ArrowDown size={13} />)}
                        </button>
                      ) : col.label}
                    </th>
                  ))}
                  {renderActions && <th scope="col" className="px-4 py-3 text-right font-semibold">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map(row => (
                  <tr key={rowKey(row)} className="hover:bg-raised/60">
                    {columns.map(col => (
                      <td key={col.key} className="px-4 py-3 align-middle text-ink">
                        {col.render ? col.render(row) : row[col.key]}
                      </td>
                    ))}
                    {renderActions && (
                      <td className="px-4 py-3 text-right align-middle whitespace-nowrap">
                        {renderActions(row)}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {pagination && pagination.totalPages > 1 && onPageChange && (
            <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted">
              <span>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={pagination.page <= 1}
                  onClick={() => onPageChange(pagination.page - 1)}
                >
                  <ChevronLeft size={14} aria-hidden="true" /> Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => onPageChange(pagination.page + 1)}
                >
                  Next <ChevronRight size={14} aria-hidden="true" />
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
