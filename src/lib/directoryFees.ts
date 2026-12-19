// Helper for student fee summary (Reconciled with Finance fee engine, components, and ledger)
export function directoryFees(student: any, courses: any[]) {
  const progId = typeof student.selectedProgram === 'object' ? student.selectedProgram?._id : student.selectedProgram;
  const courseObj = courses.find(c => c._id === progId || c.id === progId || c.code === student.courseCode);

  let courseBaseFee = Number(courseObj?.tuitionFee) || Number(student.courseTuitionFee || student.course_tuition_fee) || 0;
  if (Array.isArray(courseObj?.semesterFees) && courseObj.semesterFees.length > 0) {
    const sumSem = courseObj.semesterFees.reduce((acc: number, sf: any) => acc + (Number(sf.fee) || 0), 0);
    if (sumSem > 0) courseBaseFee = sumSem;
  }

  const feesObj = student?.fees || {};
  const hasYears = Boolean(feesObj.years && Array.isArray(feesObj.years) && feesObj.years.length > 0);
  const isConfigured = Boolean(feesObj.isConfigured || hasYears);

  let total = Number(student.totalFee ?? student.total_fee) || 0;
  let paid = Number(student.paidFee ?? student.paid_fee) || 0;
  let gross = 0;
  let discount = 0;

  if (hasYears) {
    let calcGross = 0;
    let calcPaid = 0;
    let calcDiscount = 0;

    feesObj.years.forEach((fy: any) => {
      let yrGross = 0;
      let yrPaid = 0;

      if (Array.isArray(fy.components) && fy.components.length > 0) {
        fy.components.forEach((c: any) => {
          yrGross += Number(c.amount) || 0;
          yrPaid += Number(c.paid) || 0;
        });
      } else {
        yrGross += (Number(fy.tuition?.total) || 0) + (Number(fy.exam?.total) || 0) + (Number(fy.transport?.total) || 0) + (Number(fy.other?.total) || 0);
        yrPaid += (Number(fy.tuition?.paid) || 0) + (Number(fy.exam?.paid) || 0) + (Number(fy.transport?.paid) || 0) + (Number(fy.other?.paid) || 0);
      }

      if (Number(fy.yearPaid) > 0 && yrPaid === 0) {
        yrPaid = Number(fy.yearPaid);
      }

      const yrDisc = Number(fy.discount) || 0;
      calcDiscount += yrDisc;
      calcGross += Math.max(0, yrGross - yrDisc);
      calcPaid += yrPaid;
    });

    discount = calcDiscount;
    if (calcGross > 0) total = calcGross;
    if (calcPaid > paid) paid = calcPaid;
  }

  if (Number(feesObj.totalPaid) > paid) {
    paid = Number(feesObj.totalPaid);
  }

  // Direct component-level paid attributes on student
  const directCompsPaid = (Number(student.tuitionPaid || student.tuition_paid) || 0) +
                          (Number(student.examPaid || student.exam_paid) || 0) +
                          (Number(student.transportPaid || student.transport_paid) || 0) +
                          (Number(student.otherPaid || student.other_paid) || 0);
  if (directCompsPaid > paid) {
    paid = directCompsPaid;
  }

  // Default to Course base fee if total is 0
  if (total === 0 && courseBaseFee > 0) {
    total = courseBaseFee;
    gross = courseBaseFee;
  }

  const balance = Math.max(0, total - paid);
  let status: "paid" | "partial" | "unpaid" = "unpaid";
  if (total > 0) {
    if (paid >= total) status = "paid";
    else if (paid > 0) status = "partial";
    else status = "unpaid";
  } else if (student.feeStatus === "paid" || student.fee_status === "paid") {
    status = "paid";
  }

  const percentage = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 0;

  return { isConfigured, gross, discount, total, paid, balance, status, percentage, courseBaseFee, courseObj };
}
