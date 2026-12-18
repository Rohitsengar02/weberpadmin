import { NextResponse } from "next/server";
import { libraryRequest, bookFields } from "@/lib/library";
import { query } from "@/lib/postgres";

export function GET() {
  return libraryRequest(async () => {
    const [catalogResult,loanResult,categories,activity,low,missing,issued,returned,recent] = await Promise.all([
      query(`SELECT count(*)::int AS titles,coalesce(sum(total),0)::int AS total,
             coalesce(sum(available),0)::int AS available,count(*) FILTER(WHERE created_at>=now()-interval '30 days')::int AS new FROM books`),
      query(`SELECT count(*) FILTER(WHERE status IN ('Active','Overdue'))::int AS active,
              count(*) FILTER(WHERE status='Lost')::int AS lost,
              count(*) FILTER(WHERE "displayStatus"='Overdue')::int AS overdue,
              count(DISTINCT student->>'_id') FILTER(WHERE status IN ('Active','Overdue'))::int AS consumers,
              coalesce(sum(fine) FILTER(WHERE status IN ('Active','Overdue')),0) AS fines FROM library_circulation`),
      query('SELECT category AS "_id",sum(total)::int AS count,count(*)::int AS unique FROM books GROUP BY category ORDER BY count DESC'),
      query('SELECT * FROM library_circulation ORDER BY "createdAt" DESC LIMIT 5'),
      query('SELECT title FROM books WHERE available=0 ORDER BY id LIMIT 2'),
      query('SELECT title FROM books WHERE shelf IS NULL ORDER BY id LIMIT 2'),
      query(`SELECT student,book FROM library_circulation WHERE status IN ('Active','Overdue') ORDER BY "createdAt" DESC LIMIT 2`),
      query(`SELECT student,book FROM library_circulation WHERE status='Returned' ORDER BY "updatedAt" DESC LIMIT 2`),
      query(`SELECT ${bookFields} FROM books ORDER BY created_at DESC LIMIT 3`)
    ]);
    const catalog=catalogResult.rows[0], loans=loanResult.rows[0], availableBooksCount=catalog.available;
    const categoryStats=categories.rows, recentActivity=activity.rows, recentBooks=recent.rows;
    const lowStockBooks=low.rows,missingShelfBooks=missing.rows,recentIssueEvents=issued.rows,recentReturnEvents=returned.rows;
        const notifications = [
            ...recentIssueEvents.map(issue => ({
                text: `${issue.student?.firstName || 'Student'} borrowed '${issue.book?.title || 'a book'}'.`,
                time: 'Recently issued',
                type: 'issue'
            })),
            ...recentReturnEvents.map(issue => ({
                text: `${issue.student?.firstName || 'Student'} returned '${issue.book?.title || 'a book'}'.`,
                time: 'Recently returned',
                type: 'return'
            })),
            ...lowStockBooks.map(b => ({
                text: `${b.title} books are out of stock.`,
                time: 'Just now',
                type: 'low_stock'
            })),
            ...missingShelfBooks.map(b => ({
                text: `${b.title} is not assigned to any shelf.`,
                time: '2 hours ago',
                type: 'missing_shelf'
            }))
        ];
        
        return NextResponse.json({
            // Old stats (kept for backward compatibility if needed)
            totalUniqueBooks: catalog.titles,
            totalStock: catalog.total,
            activeIssues: loans.active,
            overdue: loans.overdue,
            uniqueActiveConsumers: loans.consumers,
            totalFineDues: loans.fines,
            categoryStats: categoryStats,
            
            // New Libro Dashboard stats
            newBooksCount: catalog.new,
            lostBooksCount: loans.lost,
            borrowedBooksCount: loans.active,
            availableBooksCount: availableBooksCount,
            reportStats: {
                total: catalog.total,
                new: catalog.new,
                issued: loans.active,
                lost: loans.lost,
                available: availableBooksCount
            },
            activityFeed: recentActivity,
            recentBooks: recentBooks,
            notifications: notifications
        });
  });
}
