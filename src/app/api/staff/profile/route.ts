import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/adminSession";
import { query } from "@/lib/postgres";
import { domainError } from "@/lib/domainError";
import { invalidateUsers } from "@/lib/users";

export async function GET() {
  const user = await currentAccount();
  if (!user) return NextResponse.json({error:"Unauthorized"}, {status:401});
  try {
    const { rows: [profile] } = await query(
      `SELECT concat_ws(' ',u.first_name,u.last_name) AS name, u.email,
        coalesce(nullif(u.phone,''),'N/A') AS phone, coalesce(nullif(u.department,''),'General') AS department,
        coalesce(f.designation,'Staff') AS designation, coalesce(f.joined_date,u.created_at) AS "joinedDate",
        coalesce(f.subjects,'{}'::text[]) AS subjects, u.profile_photo AS "profilePhoto"
       FROM users u LEFT JOIN LATERAL (
         SELECT subjects,designation,joined_date FROM faculty_assignments WHERE user_id=u.id ORDER BY joined_date,id LIMIT 1
       ) f ON true WHERE u.id=$1`, [user.id]
    ).catch(error => {
      if (error.code !== '42P01') throw error;
      return query(`SELECT concat_ws(' ',first_name,last_name) AS name,email,phone,department,designation,
        created_at AS "joinedDate",ARRAY[]::text[] AS subjects,profile_photo AS "profilePhoto"
        FROM users WHERE id=$1`, [user.id]);
    });
    return profile ? NextResponse.json({profile}) : NextResponse.json({error:"Profile unavailable"}, {status:404});
  } catch (error) { return domainError(error); }
}

export async function PATCH(req: Request) {
  const user = await currentAccount();
  if (!user) return NextResponse.json({error:"Unauthorized"}, {status:401});
  const {profilePhoto} = await req.json();
  try {
    if (profilePhoto) {
      await query("UPDATE users SET profile_photo=$2, updated_at=now() WHERE id=$1", [user.id,profilePhoto]);
      await invalidateUsers();
    }
    return NextResponse.json({success:true,message:"Profile updated successfully"});
  } catch (error) { return domainError(error); }
}
