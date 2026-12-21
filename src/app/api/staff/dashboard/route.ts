import { query } from "@/lib/postgres";
import { domainError } from "@/lib/domainError";
import { currentAccount } from "@/lib/adminSession";
import { NextResponse } from "next/server";

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export async function GET(req: Request) {
    try {
        const actor = await currentAccount();
        if (!actor) return NextResponse.json({error:"Unauthorized"}, {status:401});
        const staffId = actor.id;
        const todayDayName = DAYS[new Date().getDay()];
        const [schedule, noticeList, account] = await Promise.all([
            query(`SELECT t.schedule,jsonb_build_object('name',c.name) AS "courseId",
                      jsonb_build_object('name',b.name) AS "branchId" FROM timetables t
                   JOIN courses c ON c.id=t.course_id JOIN branches b ON b.id=t.branch_id
                   WHERE target_type='Class' AND schedule @> jsonb_build_array(jsonb_build_object('slots',
                      jsonb_build_array(jsonb_build_object('facultyUserId',$1::text))))`, [staffId]),
            query(`SELECT id AS "_id",title,description,created_at AS "createdAt"
                   FROM notices WHERE (author_id=$1 OR (student_id IS NULL AND course_id IS NULL AND branch_id IS NULL
                     AND target_class IN ('All','Staff','Faculty'))) AND (NOT is_scheduled OR scheduled_for<=now())
                   ORDER BY created_at DESC,id LIMIT 3`, [staffId]).catch(error => {
                if (error.code === '42P01') return {rows: null};
                throw error;
            }),
            query(`SELECT first_name AS "firstName",last_name AS "lastName",profile_photo AS "profilePhoto"
                   FROM users WHERE id=$1`, [staffId])
        ]);
        const timetables = schedule.rows;
        const notices = noticeList.rows;
        let todayClasses: any[] = [];
        let uniqueCourses = new Set<string>();
        let weeklyClassesCount = 0;

        for (const tt of timetables) {
            if (!tt.schedule) continue;
            
            // Collect unique courses the staff teaches
            let teachesHere = false;
            for (const dayPlan of tt.schedule) {
                if (dayPlan.slots) {
                    const mySlots = dayPlan.slots.filter((s: any) => s.facultyUserId?.toString() === staffId);
                    if (mySlots.length > 0) {
                        teachesHere = true;
                        weeklyClassesCount += mySlots.length;
                    }
                }
            }
            if (teachesHere && tt.courseId) {
                uniqueCourses.add((tt.courseId as any).name || "Unknown Course");
            }

            for (const dayPlan of tt.schedule) {
                if (dayPlan.day !== todayDayName || !dayPlan.slots) continue;
                
                const mySlots = dayPlan.slots.filter((s: any) => s.facultyUserId?.toString() === staffId);
                for (const slot of mySlots) {
                    let className = "N/A";
                    if (tt.courseId) {
                        const courseName = (tt.courseId as any).name || '';
                        const branchName = (tt.branchId as any)?.name ? ` - ${(tt.branchId as any).name}` : '';
                        className = `${courseName}${branchName}`;
                    }

                    // Determine status (mocked based on current time could be added, just defaulting to Upcoming)
                    todayClasses.push({
                        subject: slot.subject || "Subject",
                        class: className,
                        time: `${slot.startTime} - ${slot.endTime}`,
                        room: slot.location || "TBA",
                        status: "Upcoming"
                    });
                }
            }
        }
        
        // Fetch the user to personalize the dashboard
        const staffUser = account.rows[0];
        const staffName = staffUser ? `${staffUser.firstName} ${staffUser.lastName}` : "Staff";

        return NextResponse.json({
            kpis: {
                classesToday: todayClasses.length,
                programsTaught: uniqueCourses.size || 0,
                weeklyClasses: weeklyClassesCount
            },
            schedule: todayClasses,
            notices: notices,
            staffProfile: { 
                name: staffName,
                profilePhoto: staffUser?.profilePhoto || null
            }
        });
    } catch (error) {
        console.error("Dashboard Error:", error);
        return domainError(error);
    }
}
