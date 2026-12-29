import { NextResponse } from "next/server";
import { readBatch } from "@/lib/postgres";
import { mapPgStudents } from "@/lib/studentMapper";
import { mapPgTransactions, mapPgPayouts } from "@/lib/financeMapper";
import { readSnapshot } from "@/lib/redis";
import { getStaffDirectory } from "@/lib/staffDirectory";
import { compressedJson } from "@/lib/compressedJson";

export const dynamic = 'force-dynamic';

const FINANCE_BUNDLE_CACHE_KEY = "fee:bundle:master";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const bust = searchParams.get("bust") === "true" || searchParams.get("refresh") === "true";

    const { data, source } = await readSnapshot(FINANCE_BUNDLE_CACHE_KEY, loadFinance, bust);
    return compressedJson(request, data, {
      headers: { "X-Cache-Source": source, "Cache-Control": "private, no-store" }
    });
  } catch (error) {
    console.error("Finance load failed", error);
    return NextResponse.json({ error: "Failed to generate finance bundle" }, { status: 500 });
  }
}

async function loadFinance() {
    const [[
      branchesRes, coursesRes, studentsRes, txnsRes, payoutsRes,
      categoriesRes, alertsRes, txnSumRes
    ], staffList] = await Promise.all([readBatch([
      'SELECT * FROM branches ORDER BY created_at DESC',
      `
        SELECT 
          c.*,
          b.name as branch_name,
          b.code as branch_code
        FROM courses c
        LEFT JOIN branches b ON c.branch_id = b.id
        ORDER BY c.created_at DESC
      `,
      `
        SELECT 
          s.id, s.student_id, s.enrollment_number, s.admission_number, s.first_name, s.middle_name,
          s.last_name, s.email, s.mobile, s.parent_mobile, s.address, s.selected_branch, s.selected_program,
          s.selected_semester, s.selected_section, s.batch, s.course_year, s.admission_year, s.session_year,
          s.fees, s.total_fee, s.paid_fee, s.fee_balance, s.fee_status, s.status, s.student_status,
          coalesce(nullif(s.father_name, ''), s.documents->>'fatherName', s.documents->>'father_name') AS father_name,
          b.name as branch_name,
          b.code as branch_code,
          c.name as course_name,
          c.code as course_code,
          c.duration as course_duration,
          c.tuition_fee as course_tuition_fee
        FROM students s
        LEFT JOIN branches b ON s.selected_branch = b.id
        LEFT JOIN courses c ON s.selected_program = c.id
        WHERE s.student_status = 'Active'
        ORDER BY s.first_name ASC
      `,
      `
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
          s.applicant_photo as student_photo,
          b.name as branch_name,
          c.name as course_name,
          c.code as course_code
        FROM fee_transactions t
        LEFT JOIN students s ON t.student_id = s.id
        LEFT JOIN branches b ON s.selected_branch = b.id
        LEFT JOIN courses c ON t.course_id = c.id
        ORDER BY t.payment_date DESC, t.created_at DESC
        LIMIT 250
      `,
      `
        SELECT p.*
        FROM payouts p
        ORDER BY p.payment_date DESC, p.created_at DESC
        LIMIT 100
      `,
      'SELECT * FROM fee_categories ORDER BY is_mandatory DESC, name ASC',
      'SELECT * FROM fee_alerts ORDER BY created_at DESC LIMIT 50',
      "SELECT COALESCE(SUM(amount), 0) as total FROM fee_transactions WHERE status = 'Completed'",
    ]), getStaffDirectory()]);

    // Format Branches
    const branches = branchesRes.rows.map(b => ({
      _id: b.id,
      id: b.id,
      code: b.code,
      name: b.name,
      deanName: b.dean_name,
      contactEmail: b.contact_email,
      contactExt: b.contact_ext,
      iconName: b.icon_name || 'business_center_rounded',
      colorHex: b.color_hex || '#4F46E5',
      location: b.location,
      establishedYear: b.established_year,
      createdAt: b.created_at,
      updatedAt: b.updated_at
    }));

    // Format Courses
    const courses = coursesRes.rows.map(c => ({
      _id: c.id,
      id: c.id,
      name: c.name,
      code: c.code,
      branchId: c.branch_id,
      branchName: c.branch_name,
      branchCode: c.branch_code,
      duration: c.duration,
      tuitionFee: Number(c.tuition_fee) || 0,
      semesterFees: typeof c.semester_fees === 'string' ? JSON.parse(c.semester_fees) : (c.semester_fees || []),
      feeStructureTemplate: typeof c.fee_structure_template === 'string' ? JSON.parse(c.fee_structure_template) : (c.fee_structure_template || []),
      status: c.status,
      createdAt: c.created_at,
      updatedAt: c.updated_at
    }));

    // Format Students
    const students = mapPgStudents(studentsRes.rows).map(s => ({
      _id: s.id, id: s.id, studentId: s.studentId, enrollmentNumber: s.enrollmentNumber,
      admissionNumber: s.admissionNumber, name: s.name, firstName: s.firstName,
      middleName: s.middleName, lastName: s.lastName, fatherName: s.fatherName,
      email: s.email, mobile: s.mobile, parentMobile: s.parentMobile, address: s.address,
      selectedBranch: s.selectedBranch, selectedProgram: s.selectedProgram, courseName: s.courseName,
      courseCode: s.courseCode, branchName: s.branchName, branchCode: s.branchCode,
      selectedSemester: s.selectedSemester, selectedSection: s.selectedSection,
      sessionYear: s.sessionYear, admissionYear: s.admissionYear, courseYear: s.courseYear,
      batch: s.batch, courseDuration: s.courseDuration, studentStatus: s.studentStatus,
      fees: s.fees, totalFee: s.totalFee, paidFee: s.paidFee, feeBalance: s.feeBalance, feeStatus: s.feeStatus
    }));

    // Format Transactions
    const transactions = mapPgTransactions(txnsRes.rows);

    // Format Payouts
    const payouts = mapPgPayouts(payoutsRes.rows);

    // Format Categories
    const categories = categoriesRes.rows.map(c => ({
      _id: c.id,
      id: c.id,
      name: c.name,
      code: c.code,
      type: c.type,
      defaultAmount: Number(c.default_amount) || 0,
      frequency: c.frequency,
      isMandatory: Boolean(c.is_mandatory),
      description: c.description || '',
      createdAt: c.created_at,
      updatedAt: c.updated_at
    }));

    // Compute Stats
    const totalCollected = Number(txnSumRes.rows[0]?.total) || 0;
    const activeStudentCount = students.length;

    let totalReceivable = 0;
    for (const s of students) {
      if (!s) continue;
      totalReceivable += Number(s.totalFee) || 0;
    }

    const stats = {
      totalCollected,
      totalReceivable,
      activeStudentCount
    };

    // Format Alerts Data
    const alerts = alertsRes.rows.map(a => ({
      _id: a.id,
      id: a.id,
      studentId: a.student_id,
      studentName: a.student_name,
      admissionNumber: a.admission_number,
      parentContact: a.parent_contact,
      alertType: a.alert_type,
      title: a.title,
      message: a.message,
      channel: a.channel,
      status: a.status,
      outstandingAmount: Number(a.outstanding_amount) || 0,
      sentAt: a.sent_at,
      createdAt: a.created_at
    }));

    // Find defaulters from students
    const defaulters: any[] = [];
    for (const st of students) {
      if (!st) continue;
      const stTotal = Number(st.totalFee) || 0;
      const stPaid = Number(st.paidFee) || 0;
      const stBalance = Math.max(0, stTotal - stPaid);

      if (stBalance > 0) {
        defaulters.push({
          _id: st._id || st.id,
          id: st._id || st.id,
          firstName: st.firstName,
          lastName: st.lastName,
          admissionNumber: st.admissionNumber,
          enrollmentNumber: st.enrollmentNumber,
          mobile: st.mobile,
          branchName: st.branchName || 'Main Campus',
          courseName: st.courseName || 'General',
          courseCode: st.courseCode || '',
          outstandingAmount: stBalance,
          riskLevel: stBalance > 50000 ? 'High' : stBalance > 20000 ? 'Medium' : 'Low'
        });
      }
    }

    const alertsData = {
      summary: {
        totalAlerts: alerts.length,
        totalDefaultersCount: defaulters.length,
        totalOutstandingSum: defaulters.reduce((acc, d) => acc + d.outstandingAmount, 0),
        highRiskCount: defaulters.filter(d => d.riskLevel === 'High').length
      },
      alerts,
      defaulters: defaulters.slice(0, 50)
    };

    return {
      stats,
      transactions,
      payouts,
      staffList,
      branches,
      courses,
      students,
      categories,
      alertsData
    };
}
