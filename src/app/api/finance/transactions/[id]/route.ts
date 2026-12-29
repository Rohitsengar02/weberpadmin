import { NextResponse } from "next/server";
import { query as pgQuery } from "@/lib/postgres";
import { delCache, delCachePattern } from "@/lib/redis";
import { feeHeadKey, feeTotals, hasHeadPayments, reverseFeePayment } from "@/lib/feeAllocation";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // 1. Fetch transaction
    const txnRes = await pgQuery('SELECT * FROM fee_transactions WHERE id = $1', [id]);
    if (txnRes.rows.length === 0) {
      return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
    }
    const transaction = txnRes.rows[0];
    const studentId = transaction.student_id;
    const amount = Number(transaction.amount) || 0;

    // 2. Reverse fee in student record if student exists
    if (studentId) {
      const stuRes = await pgQuery('SELECT * FROM students WHERE id = $1', [studentId]);
      if (stuRes.rows.length > 0) {
        const student = stuRes.rows[0];
        let feesObj: any = typeof student.fees === 'string' ? JSON.parse(student.fees) : (student.fees || {});
        
        if (feesObj && Array.isArray(feesObj.years)) {
          let yrNum = 1;
          if (typeof transaction.academic_year === "string" && transaction.academic_year.includes("Year")) {
            const parsed = parseInt(transaction.academic_year.replace(/[^0-9]/g, ""), 10);
            if (!isNaN(parsed)) yrNum = parsed;
          }

          const yearItem = feesObj.years.find((y: any) => y.year === yrNum);
          const catCode = transaction.category || "tuition";

          const breakup = typeof transaction.breakup === "string" ? JSON.parse(transaction.breakup) : transaction.breakup;

          if (yearItem || hasHeadPayments(breakup)) {
            if (hasHeadPayments(breakup)) {
              reverseFeePayment(feesObj, breakup);
            } else if (["tuition", "exam", "transport", "other"].includes(catCode) && !yearItem.components?.length) {
              if (yearItem[catCode] && yearItem[catCode].paid !== undefined) {
                yearItem[catCode].paid = Math.max(0, (Number(yearItem[catCode].paid) || 0) - amount);
              }
            } else {
              // Custom category
              let foundComp = false;
              if (Array.isArray(yearItem.components)) {
                const comp = yearItem.components.find((c: any) =>
                  [transaction.category_name, catCode].some(n => feeHeadKey(n) === feeHeadKey(c.category || c.title))
                );
                if (comp) {
                  comp.paid = Math.max(0, (Number(comp.paid) || 0) - amount);
                  foundComp = true;
                }
              }
              if (!foundComp) {
                if (!yearItem.other) yearItem.other = { total: 0, paid: 0 };
                yearItem.other.paid = Math.max(0, (Number(yearItem.other.paid) || 0) - amount);
              }
            }

            // Recalculate totals
            const { total: newTotalFee, paid: newPaidFee, balance: newBalance, status: newStatus } = feeTotals(feesObj.years);

            await pgQuery(`
              UPDATE students
              SET fees = $2,
                  total_fee = $3,
                  paid_fee = $4,
                  fee_balance = $5,
                  fee_status = $6,
                  updated_at = NOW()
              WHERE id = $1
            `, [studentId, JSON.stringify(feesObj), newTotalFee, newPaidFee, newBalance, newStatus]);
          }
        }
      }
    }

    // 3. Delete the transaction
    await pgQuery('DELETE FROM fee_transactions WHERE id = $1', [id]);

    // 4. Invalidate Redis caches
    await Promise.all([
      studentId ? delCache(`student:${studentId}`) : Promise.resolve(),
      studentId ? delCache(`fee:student-account:${studentId}`) : Promise.resolve(),
      delCache("fee:bundle:master"),
      delCachePattern("fee:transactions:*"),
      delCachePattern("fee:student-accounts:*"),
      delCachePattern("students:list:*"),
      delCachePattern("fee:receipts:*"),
      delCachePattern("fee:alerts:*"),
      delCache("fee:stats")
    ]);

    return NextResponse.json({ success: true, message: "Transaction deleted and fee reversed successfully" });

  } catch (error: any) {
    console.error("DELETE /api/finance/transactions/[id] error:", error);
    return NextResponse.json({ error: error.message || "Failed to delete transaction" }, { status: 500 });
  }
}
