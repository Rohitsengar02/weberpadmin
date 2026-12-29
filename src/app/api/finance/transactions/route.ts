import { NextResponse } from "next/server";
import { query as pgQuery } from "@/lib/postgres";
import { mapPgTransaction, mapPgTransactions } from "@/lib/financeMapper";
import { mapPgStudent } from "@/lib/studentMapper";
import { getCache, setCache, delCache, delCachePattern, DEFAULT_CACHE_TTL } from "@/lib/redis";
import { applyFeePayment, feeTotals, hasFeeData, yearsFromCourse, FeePaymentError } from "@/lib/feeAllocation";

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    // Student profiles always ask for current receipts.
    const refresh = searchParams.get("refresh") === "true";
    searchParams.delete("refresh");
    const queryString = searchParams.toString() || 'all';
    const cacheKey = `fee:transactions:${queryString}`;

    // 1. Try Redis cache (30 min TTL)
    const cachedTxns = refresh ? null : await getCache(cacheKey);
    if (cachedTxns) {
      return NextResponse.json(cachedTxns, {
        headers: { "X-Cache-Source": "Upstash-Redis" }
      });
    }

    const studentId = searchParams.get("studentId");
    const semester = searchParams.get("semester");
    const academicYear = searchParams.get("academicYear");
    const category = searchParams.get("category");
    const search = searchParams.get("search");
    const limit = parseInt(searchParams.get("limit") || "250", 10);

    const conditions: string[] = [];
    const params: any[] = [];
    let pIdx = 1;

    if (studentId) {
      conditions.push(`t.student_id = $${pIdx++}`);
      params.push(studentId);
    }
    if (semester && semester !== "all") {
      conditions.push(`t.semester = $${pIdx++}`);
      params.push(Number(semester));
    }
    if (academicYear && academicYear !== "all") {
      conditions.push(`t.academic_year = $${pIdx++}`);
      params.push(academicYear);
    }
    if (category && category !== "all") {
      conditions.push(`t.category = $${pIdx++}`);
      params.push(category);
    }
    if (search && search.trim() !== '') {
      conditions.push(`(
        s.first_name ILIKE $${pIdx} OR 
        s.last_name ILIKE $${pIdx} OR 
        s.enrollment_number ILIKE $${pIdx} OR 
        s.admission_number ILIKE $${pIdx} OR 
        t.transaction_id ILIKE $${pIdx} OR 
        t.receipt_number ILIKE $${pIdx}
      )`);
      params.push(`%${search.trim()}%`);
      pIdx++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    params.push(limit);

    const sql = `
      SELECT 
        t.*,
        s.first_name as student_first_name,
        s.middle_name as student_middle_name,
        s.last_name as student_last_name,
        s.student_id as student_code,
        s.enrollment_number as student_enrollment_number,
        s.admission_number as student_admission_number,
        s.mobile as student_mobile,
        s.email as student_email,
        s.selected_branch as student_branch,
        s.selected_program as student_program,
        c.name as course_name,
        c.code as course_code,
        c.duration as course_duration
      FROM fee_transactions t
      LEFT JOIN students s ON t.student_id = s.id
      LEFT JOIN courses c ON t.course_id = c.id
      ${whereClause}
      ORDER BY t.payment_date DESC, t.created_at DESC
      LIMIT $${pIdx}
    `;

    const res = await pgQuery(sql, params);
    const transactions = mapPgTransactions(res.rows);

    // 2. Cache in Redis for 30 minutes
    await setCache(cacheKey, transactions, DEFAULT_CACHE_TTL);

    return NextResponse.json(transactions, {
      headers: { "X-Cache-Source": "Neon-PostgreSQL" }
    });
  } catch (error: any) {
    console.error("Finance Transactions GET Error:", error);
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      studentId,
      amount,
      paymentDate,
      paymentMethod = "Cash",
      transactionId,
      year = 1,
      category = "tuition",
      categoryName,
      semester = 1,
      academicYear,
      notes,
      collectedBy = "Admin Finance",
      receiptNumber,
      receiptId,
      addonItems,
      allocations
    } = body;

    if (!studentId || !amount) {
      return NextResponse.json({ error: "Student ID and amount are required" }, { status: 400 });
    }

    const payNum = Number(amount);
    if (isNaN(payNum) || payNum <= 0) {
      return NextResponse.json({ error: "Valid payment amount is required" }, { status: 400 });
    }

    // 1. Fetch student from PostgreSQL
    const studentRes = await pgQuery('SELECT * FROM students WHERE id = $1', [studentId]);
    if (studentRes.rows.length === 0) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }
    const studentRow = studentRes.rows[0];

    let targetCourseId = body.courseId || studentRow.selected_program;
    if (!targetCourseId) {
      const fallbackCourse = await pgQuery('SELECT id FROM courses LIMIT 1');
      if (fallbackCourse.rows.length > 0) targetCourseId = fallbackCourse.rows[0].id;
    }

    const yrNum = Number(year) || 1;
    const catCode = category || 'tuition';

    // 2. Parse & update student's internal fees JSONB
    let feesObj: any = typeof studentRow.fees === 'string' ? JSON.parse(studentRow.fees) : (studentRow.fees || {});
    if (!feesObj || typeof feesObj !== 'object') {
      feesObj = { isConfigured: true, years: [] };
    }
    feesObj.isConfigured = true;
    if (!Array.isArray(feesObj.years)) {
      feesObj.years = [];
    }

    // A student with no fee structure yet starts from the course's heads, so the
    // receipt lists them and the balance is the real one.
    if (!hasFeeData(feesObj.years) && targetCourseId) {
      const [courseRes, priorRes] = await Promise.all([
        pgQuery('SELECT fee_structure_template, tuition_fee, duration FROM courses WHERE id = $1', [targetCourseId]),
        pgQuery(
          `SELECT amount, category, category_name, academic_year FROM fee_transactions
           WHERE student_id = $1 AND status = 'Completed' ORDER BY payment_date, created_at`,
          [studentId]
        )
      ]);
      const course = courseRes.rows[0];
      if (course) {
        const template = typeof course.fee_structure_template === 'string'
          ? JSON.parse(course.fee_structure_template)
          : course.fee_structure_template;
        const discounts = new Map<number, any>(feesObj.years.map((y: any) => [Number(y.year), y]));
        feesObj.years = yearsFromCourse(template, Number(course.tuition_fee) || 0, Number(course.duration) || 4)
          .map((y: any) => ({
            ...y,
            discount: Number(discounts.get(y.year)?.discount) || 0,
            discountReason: discounts.get(y.year)?.discountReason || ""
          }));
        for (const t of priorRes.rows) {
          applyFeePayment(feesObj, {
            year: parseInt(String(t.academic_year || "").replace(/[^0-9]/g, ""), 10) || 1,
            amount: Number(t.amount) || 0,
            category: t.category,
            categoryName: t.category_name
          });
        }
      }
    }

    const headPayments = Array.isArray(allocations) ? allocations : [];
    const addons = Array.isArray(addonItems) ? addonItems.filter((a: any) => Number(a?.amount) > 0) : [];
    const receiptRows = applyFeePayment(feesObj, {
      year: yrNum,
      amount: payNum,
      allocations: headPayments,
      addonItems: addons,
      category: catCode,
      categoryName
    });
    const addonDisplayNames: string[] = addons.map((a: any) => String(a.name || a.title || a.category || "Add-on").trim());

    const { total: newTotalFee, paid: newPaidFee, balance: newBalance, status: newStatus } = feeTotals(feesObj.years);

    // 3. Determine unique receipt number and transaction ID
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const manualReceipt = (typeof receiptNumber === 'string' && receiptNumber.trim()) 
      || (typeof receiptId === 'string' && receiptId.trim()) 
      || "";
    const finalReceiptNo = manualReceipt !== "" ? manualReceipt : `RCP-STU-${dateStr}-${randomSuffix}`;
    const txnId = transactionId && transactionId.trim() !== ""
      ? transactionId.trim()
      : `TXN-${Date.now()}-${randomSuffix}`;

    // Verify receipt number uniqueness if custom
    if (manualReceipt !== "") {
      const existing = await pgQuery('SELECT id FROM fee_transactions WHERE receipt_number = $1', [finalReceiptNo]);
      if (existing.rows.length > 0) {
        return NextResponse.json(
          { error: `Receipt ID "${finalReceiptNo}" is already in use. Please enter a unique Receipt ID.` },
          { status: 400 }
        );
      }
    }

    const txnUUID = `txn_${Date.now()}_${randomSuffix}`;
    const txnDateObj = paymentDate ? new Date(paymentDate) : new Date();

    // Saved with the receipt so a reprint always shows the same heads and amounts
    const persistedBreakup = receiptRows.map(r => ({ ...r, dueDate: txnDateObj.toISOString() }));

    const baseCategoryName = categoryName || catCode.toUpperCase();
    const finalCategoryName = (headPayments.length === 0 && addonDisplayNames.length > 0 && !addonDisplayNames.every(n => baseCategoryName.toLowerCase().includes(n.toLowerCase()))
      ? `${baseCategoryName} + ${addonDisplayNames.join(', ')}`
      : baseCategoryName).slice(0, 255);

    // 4. Insert transaction into PostgreSQL
    const insertTxnRes = await pgQuery(`
      INSERT INTO fee_transactions (
        id, student_id, course_id, receipt_number, amount, category, category_name,
        breakup, payment_date, payment_method, transaction_id, status, semester,
        academic_year, notes, collected_by, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, NOW(), NOW())
      RETURNING *
    `, [
      txnUUID,
      studentId,
      targetCourseId,
      finalReceiptNo,
      payNum,
      catCode,
      finalCategoryName,
      JSON.stringify(persistedBreakup),
      txnDateObj,
      paymentMethod || 'Cash',
      txnId,
      'Completed',
      Number(semester) || 1,
      academicYear || `Year ${yrNum}`,
      notes || '',
      collectedBy
    ]);

    // 5. Update student in PostgreSQL
    const updateStudentRes = await pgQuery(`
      UPDATE students
      SET fees = $2,
          total_fee = $3,
          paid_fee = $4,
          fee_balance = $5,
          fee_status = $6,
          updated_at = NOW()
      WHERE id = $1
      RETURNING *
    `, [
      studentId,
      JSON.stringify(feesObj),
      newTotalFee,
      newPaidFee,
      newBalance,
      newStatus
    ]);

    const updatedStudent = mapPgStudent(updateStudentRes.rows[0]);

    // 6. Query populated transaction details
    const populatedRes = await pgQuery(`
      SELECT 
        t.*,
        s.first_name as student_first_name,
        s.middle_name as student_middle_name,
        s.last_name as student_last_name,
        s.student_id as student_code,
        s.enrollment_number as student_enrollment_number,
        s.admission_number as student_admission_number,
        s.mobile as student_mobile,
        s.email as student_email,
        s.selected_branch as student_branch,
        s.selected_program as student_program,
        c.name as course_name,
        c.code as course_code,
        c.duration as course_duration
      FROM fee_transactions t
      LEFT JOIN students s ON t.student_id = s.id
      LEFT JOIN courses c ON t.course_id = c.id
      WHERE t.id = $1
    `, [txnUUID]);

    const populatedTxn = mapPgTransaction(populatedRes.rows[0] || insertTxnRes.rows[0]);

    // 7. Invalidate all affected Redis caches
    await Promise.all([
      delCache(`student:${studentId}`),
      delCache(`fee:student-account:${studentId}`),
      delCache("fee:bundle:master"),
      delCachePattern("fee:transactions:*"),
      delCachePattern("fee:student-accounts:*"),
      delCachePattern("students:list:*"),
      delCachePattern("fee:receipts:*"),
      delCachePattern("fee:alerts:*"),
      delCache("fee:stats")
    ]);

    return NextResponse.json({
      success: true,
      message: "Fee payment recorded & Receipt generated successfully",
      student: updatedStudent,
      transaction: populatedTxn,
      receiptNumber: finalReceiptNo
    });

  } catch (error: any) {
    if (error instanceof FeePaymentError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("POST /api/finance/transactions error:", error);
    return NextResponse.json({ error: error.message || "Failed to record transaction" }, { status: 500 });
  }
}
