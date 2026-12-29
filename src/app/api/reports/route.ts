import { NextRequest, NextResponse } from "next/server";
import { readQuery } from "@/lib/postgres";
import { readSnapshot } from "@/lib/redis";

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
    const start = performance.now();
    try {
        const { data, source } = await readSnapshot('dashboard:reports:summary', loadReport,
            request.nextUrl.searchParams.get('refresh') === 'true');
        const duration = Math.round(performance.now() - start);
        return NextResponse.json({ ...data, _cached: source !== 'postgres', _responseMs: duration }, {
            headers: {
                'Cache-Control': 'private, no-store',
                'X-Cache-Source': source,
                'Server-Timing': `report;dur=${duration}`
            }
        });
    } catch (error) {
        console.error('Reports API error', error);
        return NextResponse.json({ message: 'Error fetching reports data' }, { status: 500 });
    }
}

async function loadReport() {
    // One statement gives all core metrics the same snapshot without opening
    // a separate connection for each widget. Older installations lack two tables.
    const { rows: [report] } = await readQuery(`
        WITH payments AS MATERIALIZED (
            SELECT id, transaction_id, receipt_number, amount, payment_method, payment_date,
                   category_name, student_id, created_at
            FROM fee_transactions WHERE status = 'Completed'
        )
        SELECT
          (SELECT row_to_json(t) FROM (
            SELECT count(*) AS total,
                count(*) FILTER (WHERE student_status = 'Active' OR status = 'Active') AS active_count,
                sum(total_fee) AS gross_fees, sum(paid_fee) AS paid_fees, sum(fee_balance) AS balance_fees
            FROM students
          ) t) AS students,
          (SELECT count(*)::int FROM courses) AS courses,
          (SELECT row_to_json(t) FROM (
            SELECT count(*) AS count, sum(capacity) AS capacity,
                count(*) FILTER (WHERE status = 'Active') AS active_buses FROM buses
          ) t) AS buses,
          ARRAY(SELECT row_to_json(t) FROM (
            SELECT coalesce(course_name, 'Other') AS name, count(*) AS count
            FROM students GROUP BY course_name ORDER BY count DESC, name LIMIT 7
          ) t) AS distribution,
          ARRAY(SELECT row_to_json(t) FROM (
            SELECT p.*, s.admission_number, s.course_name,
                   coalesce(s.first_name || ' ' || coalesce(s.last_name, ''), 'Student') AS student_name
            FROM payments p LEFT JOIN students s ON s.id = p.student_id
            ORDER BY p.payment_date DESC, p.created_at DESC LIMIT 10
          ) t) AS receipts,
          ARRAY(SELECT row_to_json(t) FROM (
            SELECT to_char(payment_date, 'Mon') AS month_name, extract(month FROM payment_date) AS m_num,
                   sum(amount) AS total FROM payments GROUP BY 1, 2 ORDER BY 2
          ) t) AS monthly,
          ARRAY(SELECT row_to_json(t) FROM (
            SELECT to_char(p_date, 'DD Mon') AS day_name, to_char(p_date, 'YYYY-MM-DD') AS p_date,
                   count(*) AS count, sum(amount) AS total
            FROM (SELECT amount, (payment_date::timestamptz AT TIME ZONE 'Asia/Kolkata')::date AS p_date FROM payments) d
            GROUP BY d.p_date ORDER BY d.p_date
          ) t) AS daily,
          ARRAY(SELECT row_to_json(t) FROM (
            SELECT coalesce(nullif(category_name, ''), 'Other') AS name, sum(amount) AS amount
            FROM payments GROUP BY 1 ORDER BY 2 DESC
          ) t) AS categories,
          (SELECT sum(amount) FROM payments) AS collected,
          (SELECT count(*)::int FROM users) AS staff_count,
          ARRAY(SELECT row_to_json(t) FROM (
            SELECT id AS "_id", first_name AS "firstName", last_name AS "lastName",
                   role, profile_photo AS "profilePhoto", status
            FROM users WHERE role IN ('Staff', 'Faculty', 'Office', 'Admin')
            ORDER BY created_at DESC, id LIMIT 5
          ) t) AS staff,
          ARRAY(SELECT row_to_json(t) FROM (
            SELECT id AS "_id", first_name AS "firstName", last_name AS "lastName",
                   selected_program AS "selectedProgram", status, created_at AS "createdAt",
                   coalesce((SELECT c.name FROM courses c WHERE c.id = selected_program LIMIT 1), selected_program) AS "programName"
            FROM applications ORDER BY created_at DESC, id LIMIT 10
          ) t) AS applications,
          ARRAY(SELECT row_to_json(t) FROM (SELECT status AS name,count(*)::int AS value FROM applications GROUP BY status ORDER BY status) t) AS application_counts,
          to_regclass('notices') IS NOT NULL AS has_notices,
          to_regclass('inquiries') IS NOT NULL AS has_inquiries
    `);
    const recentApplications = report.applications;
    const [importantNotices, totalInquiries] = await Promise.all([
        report.has_notices ? readQuery(`
            SELECT id AS "_id", title, description, created_at AS "createdAt", target_class AS "targetClass"
            FROM notices ORDER BY created_at DESC, id LIMIT 5
        `).then(result => result.rows) : null,
        report.has_inquiries ? readQuery('SELECT count(*)::int AS count FROM inquiries')
            .then(result => result.rows[0].count) : null
    ]);

    // Process Student & Fee KPIs
    const studentRow = report.students || {};
    const totalStudents = Number(studentRow.total) || 0;
    const activeStudents = Number(studentRow.active_count);
    const totalGrossFee = Number(studentRow.gross_fees) || 0;
    const totalRevenue = Number(studentRow.paid_fees) || 0;
    const totalOutstanding = Number(studentRow.balance_fees) || Math.max(0, totalGrossFee - totalRevenue);
    const collectionRate = totalGrossFee > 0 ? Math.min(100, Math.round((totalRevenue / totalGrossFee) * 100)) : 0;

    const totalCourses = Number(report.courses) || 0;
    const busRow = report.buses || {};
    const totalBuses = Number(busRow.count) || 0;
    const activeBuses = Number(busRow.active_buses);
    const fleetCapacity = Number(busRow.capacity) || 0;

    // Course breakdown
    const palette = ['#6366f1', '#10b981', '#f59e0b', '#8b5cf6', '#06b6d4', '#ec4899', '#3b82f6'];
    const studentsByCourseData = report.distribution.map((row: any, idx: number) => {
        const count = Number(row.count) || 0;
        return {
            name: row.name,
            value: count,
            color: palette[idx % palette.length],
            percent: totalStudents > 0 ? ((count / totalStudents) * 100).toFixed(1) + '%' : '0%'
        };
    });

    // Fee collection distribution
    const feeData = report.categories.map((row: {name: string; amount: number}, index: number) => ({
        name: row.name,
        amount: Number(row.amount) || 0,
        value: Number((row.amount / 100000).toFixed(2)),
        color: palette[index % palette.length],
        percent: report.collected ? Math.round(row.amount / report.collected * 100) + '%' : '0%'
    }));

    // Process Fee Inflow Trends (Daily & Monthly)
    const feeTrendDaily: {name: string; date: string; amount: number; amountLakhs: number; count: number}[] = report.daily.map((r: any) => ({
        name: r.day_name,
        date: r.p_date,
        amount: Number(r.total) || 0,
        amountLakhs: Number(((Number(r.total) || 0) / 100000).toFixed(2)),
        count: Number(r.count) || 0
    }));

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthlyMap: Record<string, number> = {};
    report.monthly.forEach((r: any) => {
        monthlyMap[r.month_name] = Number(r.total) || 0;
    });
    const feeTrendMonthly = monthNames.map(m => ({
        name: m,
        amount: monthlyMap[m] || 0,
        amountLakhs: Number(((monthlyMap[m] || 0) / 100000).toFixed(2))
    }));

    let peakCollection = 0;
    feeTrendDaily.forEach((d: any) => {
        if (d.amount > peakCollection) peakCollection = d.amount;
    });

    // Monthly Admission trend fallback
    const admissionData = monthNames.map(name => ({
        name,
        admissions: 0
    }));

    // Revenue Chart Data
    const revenueChartData = report.monthly.map((r: any) => ({
        name: r.month_name,
        value: Number(r.total) || 0
    }));

    // Recent Activity Logs (Interleaving fee payments and applications)
    const recentTransactions = report.receipts.map((t: any) => ({
        id: t.id,
        txnId: t.transaction_id,
        receiptNumber: t.receipt_number,
        amount: Number(t.amount) || 0,
        paymentMethod: t.payment_method,
        paymentDate: t.payment_date,
        categoryName: t.category_name,
        studentId: t.student_id,
        studentName: t.student_name,
        courseName: t.course_name,
        admissionNumber: t.admission_number
    }));

    const logs: any[] = [];
    recentTransactions.forEach((txn: any) => {
        logs.push({
            id: `fee_${txn.id}`,
            type: 'Finance',
            title: `Fee Collected: ₹${txn.amount.toLocaleString('en-IN')}`,
            detail: `${txn.studentName} (${txn.courseName || 'General'}) • ${txn.paymentMethod} • Rec: ${txn.receiptNumber || 'N/A'}`,
            timestamp: txn.paymentDate,
            studentId: txn.studentId
        });
    });

    (recentApplications || []).forEach((a: any) => {
        logs.push({
            id: `adm_${a._id}`,
            type: 'Admission',
            title: `Admission Application: ${a.firstName} ${a.lastName || ''}`,
            detail: `Program: ${a.program || a.selectedProgram || 'Standard'} • Status: ${a.status || 'Pending'}`,
            timestamp: a.createdAt
        });
    });

    logs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    return {
        kpis: {
            totalStudents,
            activeStudents,
            totalStaff: report.staff_count,
            totalCourses,
            totalRevenue,
            totalGrossFee,
            totalOutstanding,
            collectionRate,
            totalBuses,
            activeBuses,
            fleetCapacity,
            totalCompletedTxns: feeTrendDaily.reduce((sum, day) => sum + day.count, 0),
            peakCollection: peakCollection,
            totalAdmissionsThisYear: 0,
            newAdmissionsThisMonth: 0,
            totalInquiries: totalInquiries,
            activeLibraryIssues: 0
        },
        applicationStatusCounts: report.application_counts,
        feeData,
        feeTrendDaily,
        feeTrendMonthly,
        studentsByCourseData,
        admissionData,
        importantNotices,
        recentTransactions,
        logs: logs.slice(0, 15),
        revenueChartData,
        activeStaffList: report.staff,
        recentApplications: recentApplications.slice(0, 5),
        updatedAt: new Date().toISOString()
    };
}
