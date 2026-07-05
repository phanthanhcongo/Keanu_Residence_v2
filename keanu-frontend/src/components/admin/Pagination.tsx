import React from 'react';

interface PaginationProps {
    currentPage: number;
    totalPages: number;
    totalItems: number;
    limit: number;
    onPageChange: (page: number) => void;
    loading?: boolean;
    itemName?: string;
}

const Pagination: React.FC<PaginationProps> = ({
    currentPage,
    totalPages,
    totalItems,
    limit,
    onPageChange,
    loading = false,
    itemName = "items"
}) => {
    if (totalItems === 0) return null;

    return (
        <div className="px-4 sm:px-6 py-4 border-t border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white text-xs text-gray-500 font-medium">
            <div>
                Showing{" "}
                <span className="font-bold text-[#1C1C1C]">
                    {(currentPage - 1) * limit + 1}-
                    {Math.min(currentPage * limit, totalItems)}
                </span>{" "}
                of <span className="font-bold text-[#1C1C1C]">{totalItems}</span> {itemName}
            </div>
            <div className="flex items-center gap-2">
                <button
                    onClick={() => onPageChange(Math.max(currentPage - 1, 1))}
                    disabled={currentPage <= 1 || loading}
                    className="px-3 py-1.5 border border-gray-200 rounded text-xs text-gray-600 font-medium hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                    Previous
                </button>
                <div className="flex items-center gap-1">
                    <span className="text-xs text-gray-500 min-w-[90px] text-center">
                        Page <span className="font-bold text-[#1C1C1C]">{currentPage}</span> / {Math.max(totalPages, 1)}
                    </span>
                </div>
                <button
                    onClick={() => onPageChange(Math.min(currentPage + 1, Math.max(totalPages, 1)))}
                    disabled={currentPage >= Math.max(totalPages, 1) || loading}
                    className="px-3 py-1.5 border border-gray-200 rounded text-xs text-gray-600 font-medium hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                    Next
                </button>
            </div>
        </div>
    );
};

export default Pagination;
